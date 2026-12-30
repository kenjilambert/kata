// Fontes que a pessoa trouxe, guardadas neste navegador. O arquivo nunca sai
// daqui: a peça e o link levam só o nome ("own:Nome da fonte").
const DB = 'kata-fonts';
const STORE = 'fonts';
const loaded = new Set();
let opening = null;
let first = null;

const open = () =>
  (opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'name' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => ((opening = null), reject(req.error));
  }));
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
};

export const OWN_FONT = /^own:[\p{L}\p{N} ._+&()-]{1,60}$/u;
/** Letras que todo aparelho já tem: o nome muda de um sistema pro outro, o jeito não. */
export const SYSTEM_FONTS = {
  // as japonesas vêm antes da genérica: sem isso só os números mudavam de letra
  serif: 'Georgia, "Times New Roman", "Noto Serif", "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "BIZ UDPMincho", "Noto Serif JP", "MS PMincho", serif',
  sans: '"Helvetica Neue", Helvetica, Arial, Roboto, "Hiragino Sans", "Yu Gothic UI", "Noto Sans JP", sans-serif',
  round: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Segoe UI", Nunito, "Hiragino Maru Gothic ProN", "HGMaruGothicMPRO", "BIZ UDPGothic", sans-serif',
  tight: 'Impact, "Haettenschweiler", "Arial Narrow", "Roboto Condensed", sans-serif-condensed, sans-serif',
  mono: 'ui-monospace, Menlo, Consolas, "Roboto Mono", "BIZ UDGothic", "Osaka-Mono", "MS Gothic", monospace',
};
export const ANY_FONT = /^(own:[\p{L}\p{N} ._+&()-]{1,60}|sys:(serif|sans|round|tight|mono))$/u;
const cleanName = (s) => s.replace(/\.(ttf|otf|ttc|woff2?)$/i, '').replace(/[^\p{L}\p{N} ._+&()-]/gu, ' ').trim().slice(0, 60) || 'Fonte';
const cssName = (name) => `kata-own ${name}`;

async function register(name, buf) {
  if (loaded.has(name)) return;
  // todos os pesos no mesmo arquivo: o navegador não engorda a letra sozinho
  const face = new FontFace(cssName(name), buf, { weight: '1 1000' });
  await face.load();
  document.fonts.add(face);
  loaded.add(name);
}
/** Põe um arquivo de fonte pra uso e devolve o valor dele ("own:Nome"). */
export async function addFont(file, given) {
  const name = cleanName(given || file.name);
  const buf = await file.arrayBuffer();
  await register(name, buf);
  await run('readwrite', (s) => s.put({ name, buf })).catch((err) => console.warn('Fonte: sem guardar', err));
  return 'own:' + name;
}
/** Abre as guardadas de outras visitas (uma vez só). */
export const loadFonts = () =>
  (first ||= run('readonly', (s) => s.getAll())
    .then((list) => Promise.all(list.map((f) => register(f.name, f.buf).catch(() => {}))))
    .catch(() => {}));
/** O arquivo de uma fonte guardada, pra ir junto num projeto. */
export const fontFile = async (name) => (await run('readonly', (s) => s.get(name)))?.buf || null;
export const ownFonts = () => [...loaded].sort((a, b) => a.localeCompare(b));
export const hasFont = (value) => !OWN_FONT.test(value) || loaded.has(value.slice(4));
/** As fontes instaladas no computador: só onde o navegador deixa, e só depois do clique. */
export const canListFonts = () => typeof window !== 'undefined' && 'queryLocalFonts' in window;
let here = null;
export const localFonts = () => (here ? [...here.keys()] : []);
export async function findLocalFonts() {
  const list = await window.queryLocalFonts();
  here = new Map();
  for (const f of list) (here.get(f.family) || here.set(f.family, []).get(f.family)).push(f);
  return localFonts();
}
/** Traz uma delas pra dentro do Kata, no peso mais perto do pedido. */
export async function takeLocalFont(family, weight = 400) {
  const list = here?.get(family) || [];
  const upright = list.filter((f) => !/italic|oblique/i.test(f.style));
  const pool = upright.length ? upright : list;
  const best = pool.find((f) => (weight >= 600 ? /^(bold|semibold|demi)/i : /^(regular|roman|book|normal|medium)/i).test(f.style)) || pool[0];
  return addFont(await best.blob(), best.fullName || family);
}
/** Dos pesos pedidos, só os que saem diferentes nesta letra: muita fonte tem dois e repete. */
const weighed = new Map();
export function realWeights(css, list = [300, 400, 500, 600, 700]) {
  if (weighed.has(css)) return weighed.get(css);
  const g = Object.assign(document.createElement('canvas'), { width: 360, height: 90 }).getContext('2d', { willReadFrequently: true });
  const ink = (w) => {
    g.clearRect(0, 0, 360, 90);
    g.font = `${w} 60px ${css}`;
    g.fillText('Hag8nor', 4, 66);
    const d = g.getImageData(0, 0, 360, 90).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) n += d[i];
    return n;
  };
  const out = [];
  let last = 0;
  for (const w of list) {
    const n = ink(w);
    if (!out.length || Math.abs(n - last) > last * 0.012) out.push(w);
    last = n;
  }
  weighed.set(css, out);
  return out;
}
/** "own:Nome" → família pro CSS, com reserva se a fonte não estiver aqui. */
export const fontCss = (value, fallback) => value.startsWith('sys:') ? SYSTEM_FONTS[value.slice(4)] : `"${cssName(value.slice(4))}", ${fallback}`;
