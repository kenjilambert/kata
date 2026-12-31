// A conta: quem entrou e a galeria que acompanha a pessoa entre aparelhos.
// A galeria deste navegador continua sendo a principal e funciona sem conta;
// a conta guarda uma cópia e junta as duas. Nada é pedido ao servidor até a
// pessoa abrir a janela de entrar.
import { listGallery, mergeGallery, onGalleryChange, onGalleryRemove, onGalleryRename } from './gallery.js';
import { cleanItems } from './galleryBackup.js';
import { loadPhoto, keepPhoto, dropPhotos, photoIdsIn } from './photos.js';
import { track } from './usage.js';
import { isDesktop } from './desktop.js';

const KEY = 'kata-conta'; // { id, nome, juntas: [peças que já estão na conta], apagar: [] }
const TOP = 1.8e6; // o servidor aceita até 1,9 MB por foto
export const TABS = ['grid-icons', 'mosaic', 'object', 'gradient', 'illusion', 'data', 'texture', 'studio', 'type', 'sound', 'video', 'camera'];

const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    if (v) localStorage.setItem(k, JSON.stringify(v));
    else localStorage.removeItem(k);
  } catch {
    /* sem espaço: vale até fechar a página */
  }
};
let local = read(KEY);
if (local && !local.id) local = null;
const S = { account: null, nets: [], mail: false, state: local ? 'wait' : 'out', used: 0, limit: 0, big: 0, count: 0 };
const listeners = new Set();
export const onAccount = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const tell = () => listeners.forEach((f) => f(S));
export const account = () => Object.assign(S, { name: local?.nome || '' });
export const isIn = () => !!local;
const set = (o) => (Object.assign(S, o), tell());
const save = () => write(KEY, local);

export class ApiError extends Error {
  constructor(status, why) {
    super(why);
    this.status = status;
  }
}
async function api(path, method = 'GET', data, type) {
  const r = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: data === undefined ? {} : { 'Content-Type': type || 'application/json' },
    body: data === undefined ? (method === 'POST' ? '{}' : undefined) : type ? data : JSON.stringify(data),
  });
  if (!r.ok) throw new ApiError(r.status, (await r.json().catch(() => ({}))).erro || 'rede');
  return r;
}
const ask = async (...a) => (await api(...a)).json();

/** Quem é, segundo o servidor. */
export async function loadAccount() {
  const d = await ask('conta');
  if (d.conta) {
    if (local?.id !== d.conta.id) {
      // outra pessoa neste navegador: as peças da conta anterior não vão pra dela
      const old = local || read(KEY + '-anterior');
      local = { id: d.conta.id, juntas: [], apagar: [], alheias: old && old.id !== d.conta.id ? [...(old.juntas || []), ...(old.alheias || [])] : old?.alheias || [] };
    }
    local.nome = d.conta.nome;
    save();
  } else if (local) forget();
  set({ account: d.conta, nets: d.redes, mail: !!d.email, state: d.conta ? (S.state === 'out' ? 'wait' : S.state) : 'out' });
  return d.conta;
}
function forget() {
  if (local) write(KEY + '-anterior', local);
  local = null;
  save();
}

// ---- chave de acesso: digital, rosto ou PIN ----
export const canPasskey = () => !isDesktop && !!(window.PublicKeyCredential && navigator.credentials?.create && window.AuthenticatorAttestationResponse?.prototype.getPublicKey);
const b64u = (buf) => btoa(Array.from(new Uint8Array(buf), (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s) => new TextEncoder().encode(s);
// o desafio volta escrito em base64url dentro do que o aparelho assina
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function createPasskey(name) {
  const c = await ask('conta/desafio', 'POST');
  const who = (S.account?.nome || name || 'Kata').trim() || 'Kata';
  const made = await navigator.credentials.create({
    publicKey: {
      challenge: unb64u(c.desafio),
      rp: { id: c.site, name: 'Kata' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: who, displayName: who },
      pubKeyCredParams: c.algs.map((alg) => ({ type: 'public-key', alg })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      attestation: 'none',
      timeout: 120000,
    },
  });
  const r = made.response;
  await ask('conta/criar', 'POST', { id: made.id, nome: name, client: b64u(r.clientDataJSON), auth: b64u(r.getAuthenticatorData()), key: b64u(r.getPublicKey()), alg: r.getPublicKeyAlgorithm() });
  await entered(S.account ? 'somou' : 'criou');
}
export async function usePasskey() {
  const c = await ask('conta/desafio', 'POST');
  const got = await navigator.credentials.get({ publicKey: { challenge: unb64u(c.desafio), rpId: c.site, userVerification: 'required', timeout: 120000 } });
  const r = got.response;
  await ask('conta/entrar', 'POST', { id: got.id, client: b64u(r.clientDataJSON), auth: b64u(r.authenticatorData), sig: b64u(r.signature) });
  await entered('entrou');
}

// ---- código curto: leva a conta pra um aparelho que não tem a chave ----
export const makeCode = async () => (await ask('conta/codigo', 'POST')).codigo;
export async function useCode(codigo) {
  await ask('conta/usar', 'POST', { codigo });
  await entered('entrou');
}

// ---- o programa de computador entra pelo navegador da pessoa ----
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Quatro letras iguais no programa e no site: a pessoa vê que é o mesmo pedido. */
export const linkSign = (mark) => [0, 1, 2, 3].map((i) => LETTERS[unb64u(mark)[i] % 31]).join('');
export const approveLink = (marca) => ask('conta/autorizar', 'POST', { marca });
export async function startLink() {
  const secret = b64u(crypto.getRandomValues(new Uint8Array(32)));
  const mark = b64u(await crypto.subtle.digest('SHA-256', bytes(secret)));
  let on = true;
  const open = () => window.open(`https://kata.kenjilambert.com/?programa=${mark}`);
  const done = (async () => {
    for (const end = Date.now() + 6e5; on && Date.now() < end; ) {
      await new Promise((r) => setTimeout(r, 2000));
      if (!on) break;
      const d = await ask('conta/ligar', 'POST', { segredo: secret }).catch((err) => {
        if (err instanceof TypeError) return {}; // sem internet por um instante: segue tentando
        throw err;
      });
      if (d.ok) return await entered('entrou'), true;
    }
    return false;
  })();
  return { sign: linkSign(mark), open, done, stop: () => (on = false) };
}

// ---- código por email ----
export const askLetter = (email, lingua) => ask('conta/carta', 'POST', { email, lingua });
export async function openLetter(codigo) {
  const { como } = await ask('conta/abrir', 'POST', { codigo });
  await entered(como);
  return como;
}

// ---- redes: abrem numa janelinha, a arte aberta fica onde está ----
const enters = new Set();
export const onEnter = (fn) => (enters.add(fn), () => enters.delete(fn));
async function entered(how) {
  if (['entrou', 'criou', 'somou'].includes(how)) {
    if (how !== 'somou') track('conta', how);
    await loadAccount();
    sync();
  }
  enters.forEach((f) => f(how));
}
export function openNet(via) {
  const w = window.open(`/api/conta/ir/${via}`, 'kata-conta', 'popup,width=520,height=680');
  if (!w) location.href = `/api/conta/ir/${via}`;
}

export async function rename(nome) {
  const d = await ask('conta/nome', 'POST', { nome });
  local.nome = d.nome;
  save();
  set({ account: { ...S.account, nome: d.nome } });
}
/** wipe: num computador emprestado, tira daqui as peças que estão na conta. */
export async function leaveAccount(wipe) {
  await ask('conta/sair', 'POST');
  if (wipe) {
    const mine = new Set(local?.juntas);
    const items = await listGallery();
    const out = items.filter((i) => mine.has(uidOf(i)));
    await mergeGallery({ drop: out.map((i) => i.id) });
    // as fotos delas saem junto, menos as que outra peça ainda usa
    const used = photoIdsIn(items.filter((i) => !mine.has(uidOf(i))).map((i) => i.snap));
    await dropPhotos([...photoIdsIn(out.map((i) => i.snap))].filter((id) => !used.has(id)));
  }
  forget();
  set({ account: null, state: 'out' });
}
export async function eraseAccount() {
  await ask('conta/apagar', 'POST');
  local = null;
  save();
  set({ account: null, state: 'out' });
}

// ---- a galeria ----
export const uidOf = (i) => `${i.tab}.${i.createdAt}`;
/** O que sobe, o que desce e o que sai. Só conta, sem mexer em nada. */
export function planSync({ here, there, dead, joined, foreign, toDelete }) {
  const mine = new Set(here);
  const cloud = new Set(there);
  const gone = new Set([...dead, ...toDelete]);
  const not = new Set(foreign);
  return {
    up: here.filter((u) => !cloud.has(u) && !gone.has(u) && !not.has(u)),
    down: there.filter((u) => !mine.has(u) && !gone.has(u)),
    drop: here.filter((u) => dead.includes(u)),
    kill: toDelete.filter((u) => !dead.includes(u)),
    joined: here.filter((u) => cloud.has(u) || joined.includes(u)),
  };
}
async function pool(list, fn, wide = 3) {
  const todo = [...list];
  await Promise.all(Array.from({ length: Math.min(wide, todo.length) }, async () => {
    while (todo.length) await fn(todo.shift());
  }));
}
/** Foto que passa do limite sobe um pouco menor; a daqui não muda. */
async function fit(blob) {
  if (blob.size <= TOP && /^image\/(png|jpeg|webp|gif|avif)$/.test(blob.type)) return blob;
  const img = await createImageBitmap(blob);
  try {
    for (const [side, q] of [[2400, 0.86], [2000, 0.8], [1600, 0.75], [1200, 0.7]]) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const out = await new Promise((r) => c.toBlob(r, 'image/webp', q));
      if (out && out.size <= TOP) return out;
    }
  } finally {
    img.close();
  }
  return null;
}

let running = null;
let again = false;
export function sync() {
  if (!local) return Promise.resolve();
  if (running) return (again = true), running;
  running = (navigator.locks ? navigator.locks.request('kata-conta', run) : run()).catch((err) => {
    if (err.status === 401) (forget(), set({ account: null, state: 'out' }));
    else set({ state: err.message === 'cheia' || err.message === 'lotado' ? 'full' : 'fail' });
    if (!(err instanceof ApiError) && !(err instanceof TypeError)) console.error('Conta', err);
  }).finally(() => {
    running = null;
    if (again) (again = false), sync();
  });
  return running;
}
async function run() {
  if (!local) return;
  set({ state: 'busy' });
  const [items, cloud] = [await listGallery(), await ask('galeria')];
  if (cloud.conta !== local.id) return void (await loadAccount());
  const byUid = new Map(items.map((i) => [uidOf(i), i]));
  const p = planSync({ here: [...byUid.keys()], there: cloud.pecas, dead: cloud.apagadas, joined: local.juntas, foreign: local.alheias || [], toDelete: local.apagar });
  await pool(p.kill, async (u) => (await api('galeria/peca/' + u, 'DELETE'), (local.apagar = local.apagar.filter((x) => x !== u))));
  local.apagar = local.apagar.filter((u) => !cloud.apagadas.includes(u));
  if (p.drop.length) await mergeGallery({ drop: p.drop.map((u) => byUid.get(u).id) });

  // sobe: primeiro as fotos, senão a peça chega no outro aparelho sem imagem
  let big = 0;
  const hold = new Set([...cloud.pecas, ...p.up]);
  const kept = items.filter((i) => hold.has(uidOf(i)));
  const sent = new Set(cloud.fotos);
  await pool([...photoIdsIn(kept.map((i) => i.snap))].filter((id) => !sent.has(id)), async (id) => {
    const blob = await loadPhoto(id).catch(() => null);
    const small = blob && (await fit(blob).catch(() => null));
    if (small) await api('galeria/foto/' + id, 'PUT', small, small.type);
  }, 2);
  const ok = new Set(p.joined);
  // peça que só mudou de nome sobe de novo
  const names = (local.nomes || []).filter((u) => byUid.has(u) && !p.up.includes(u) && cloud.pecas.includes(u));
  await pool([...p.up, ...names], async (u) => {
    const { tab, snap, thumb, ratio, createdAt, name } = byUid.get(u);
    try {
      await api('galeria/peca/' + u, 'PUT', { tab, snap, thumb, ratio, createdAt, ...(name ? { name } : {}) });
      ok.add(u);
      local.nomes = (local.nomes || []).filter((x) => x !== u);
    } catch (err) {
      if (err.status !== 413) throw err;
      big++;
    }
  });
  // desce
  const add = [];
  await pool(p.down, async (u) => {
    const [it] = cleanItems([await ask('galeria/peca/' + u)], TABS);
    if (!it || uidOf(it) !== u) return;
    for (const id of photoIdsIn(it.snap)) {
      if (await loadPhoto(id).catch(() => null)) continue;
      const r = await api('galeria/foto/' + id).catch((err) => {
        if (err.status === 404) return null;
        throw err;
      });
      if (r) await keepPhoto(id, await r.blob());
    }
    add.push(it);
    ok.add(u);
  });
  await mergeGallery({ add });
  if (!local) return;
  local.juntas = [...ok].filter((u) => !p.drop.includes(u));
  save();
  const used = p.up.length || p.kill.length ? (await ask('galeria')).usado : cloud.usado;
  set({ state: big ? 'big' : 'ok', big, used, limit: cloud.limite, count: local?.juntas.length || 0 });
}

/** Liga tudo. Quem nunca entrou não faz nenhum pedido ao servidor. */
export function initAccount() {
  const url = new URL(location.href);
  const how = url.searchParams.get('conta');
  if (how) {
    url.searchParams.delete('conta');
    history.replaceState(history.state, '', url);
    entered(how);
  }
  try {
    new BroadcastChannel('kata-conta').onmessage = (e) => typeof e.data === 'string' && entered(e.data);
  } catch {
    /* navegador antigo: a janelinha volta pro site sozinha */
  }
  onGalleryRemove((item) => {
    if (!local) return;
    local.apagar = [...new Set([...local.apagar, uidOf(item)])].slice(-2000);
    local.juntas = local.juntas.filter((u) => u !== uidOf(item));
    save();
  });
  onGalleryRename((item) => {
    if (!local) return;
    local.nomes = [...new Set([...(local.nomes || []), uidOf(item)])].slice(-2000);
    save();
  });
  let t = 0;
  onGalleryChange(() => {
    if (!local) return;
    if (running) return void (again = true);
    clearTimeout(t);
    t = setTimeout(sync, 1200);
  });
  // volta de outro aparelho: confere de novo, no máximo a cada 5 minutos
  let last = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !local || Date.now() - last < 3e5) return;
    last = Date.now();
    sync();
  });
  window.addEventListener('online', () => local && sync());
  if (local && !how) setTimeout(() => loadAccount().then(sync, () => set({ state: 'fail' })), 2500);
}
