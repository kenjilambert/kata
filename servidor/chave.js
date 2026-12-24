// Chave de acesso (digital, rosto ou PIN do aparelho). O navegador guarda a
// parte secreta; aqui fica só a chave pública, que não serve pra entrar.
import { b64u, unb64u, sha256, Stop } from './base.js';

const ALG = {
  '-7': [{ name: 'ECDSA', namedCurve: 'P-256' }, { name: 'ECDSA', hash: 'SHA-256' }],
  '-257': [{ name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, { name: 'RSASSA-PKCS1-v1_5' }],
};
export const ALGS = [-7, -257];
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** O que o navegador assinou: tipo, desafio, site e que a pessoa confirmou. */
async function check(url, type, clientData, authData) {
  let c;
  try {
    c = JSON.parse(new TextDecoder().decode(clientData));
  } catch {
    throw new Stop(400, 'chave');
  }
  if (c.type !== type || c.origin !== url.origin || c.crossOrigin === true) throw new Stop(400, 'chave');
  if (authData.length < 37 || !same(authData.slice(0, 32), new Uint8Array(await sha256(url.hostname)))) throw new Stop(400, 'chave');
  if ((authData[32] & 5) !== 5) throw new Stop(400, 'chave'); // presente e conferida
  return c.challenge;
}
export const challengeOf = (clientData) => {
  try {
    return String(JSON.parse(new TextDecoder().decode(unb64u(clientData))).challenge);
  } catch {
    throw new Stop(400, 'chave');
  }
};

export async function checkNew(url, d, challenge) {
  const auth = unb64u(d.auth);
  if ((await check(url, 'webauthn.create', unb64u(d.client), auth)) !== challenge) throw new Stop(400, 'chave');
  // o número da chave também vem dentro do que o aparelho montou
  const size = (auth[53] << 8) | auth[54];
  if (!(auth[32] & 64) || size < 16 || size > 1023 || b64u(auth.slice(55, 55 + size)) !== d.id) throw new Stop(400, 'chave');
  if (!ALG[d.alg]) throw new Stop(400, 'chave');
  await crypto.subtle.importKey('spki', unb64u(d.key), ALG[d.alg][0], false, ['verify']).catch(() => {
    throw new Stop(400, 'chave');
  });
  return { id: d.id, key: d.key, alg: d.alg, count: counter(auth) };
}
const counter = (a) => ((a[33] << 24) | (a[34] << 16) | (a[35] << 8) | a[36]) >>> 0;

// ECDSA vem em DER; o WebCrypto quer os dois números colados, 32 + 32
export function rawSignature(der) {
  const bad = () => new Stop(400, 'chave');
  if (der[0] !== 0x30 || der[1] !== der.length - 2) throw bad();
  const out = new Uint8Array(64);
  let at = 2;
  for (const end of [32, 64]) {
    if (der[at] !== 2) throw bad();
    const n = der[at + 1];
    let v = der.slice(at + 2, at + 2 + n);
    at += 2 + n;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    if (!v.length || v.length > 32) throw bad();
    out.set(v, end - v.length);
  }
  if (at !== der.length) throw bad();
  return out;
}

export async function checkLogin(url, d, challenge, saved) {
  const auth = unb64u(d.auth);
  const client = unb64u(d.client);
  if ((await check(url, 'webauthn.get', client, auth)) !== challenge) throw new Stop(400, 'chave');
  const [how, verify] = ALG[saved.alg];
  const key = await crypto.subtle.importKey('spki', unb64u(saved.chave), how, false, ['verify']);
  const hash = new Uint8Array(await sha256(client));
  const signed = new Uint8Array(auth.length + 32);
  signed.set(auth);
  signed.set(hash, auth.length);
  const sig = unb64u(d.sig);
  if (!(await crypto.subtle.verify(verify, key, saved.alg === -7 ? rawSignature(sig) : sig, signed))) throw new Stop(400, 'chave');
  // contador que anda pra trás é chave copiada; zero é chave sincronizada
  const count = counter(auth);
  if ((count || saved.contador) && count <= saved.contador) throw new Stop(400, 'chave');
  return count;
}
