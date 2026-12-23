// Link que abre uma peça: `#<aba>=<código>`. O código é o mesmo estado que o
// Histórico e a Galeria guardam, em base64url. Quem abre recebe a peça
// editável. O endereço é texto de fora: nada daqui é confiável, então
// matchShape() só deixa passar o que tem o mesmo formato do estado da aba, e a
// aba ainda confere os limites (cleanLink em createHistory).

// base64url de UTF-8 (o JSON pode ter acento)
export function encodeState(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeState(text) {
  try {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// acima disso o link fica grande demais pra chat e e-mail
export const MAX_LINK_CODE = 12000;

export function buildLink(tab, value) {
  return `${location.origin}${location.pathname}#${tab}=${encodeState(value)}`;
}

// lê e LIMPA o endereço: um F5 não reaplica o link em cima do que já mudou
export function takeLinkState(tab) {
  const head = `#${tab}=`;
  if (!location.hash.startsWith(head)) return undefined;
  const value = decodeState(location.hash.slice(head.length));
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch {
    /* só cosmético */
  }
  return value && typeof value === 'object' ? value : null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Copia de `value` só o que existe em `ref` com o mesmo tipo. Texto não pode
// ter < > " ' ` (nada daqui vira marcação); cor continua tendo que ser hex.
// Lista: cada item é comparado com o primeiro item da referência.
// `undefined` = não serve.
export function matchShape(value, ref, depth = 0) {
  if (depth > 7) return undefined; // os pontos da linha do tempo ficam no sétimo nível
  if (ref === null || ref === undefined) return value === null || typeof value === 'boolean' || Number.isFinite(value) ? value : safeText(value);
  if (typeof ref === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof ref === 'boolean') return typeof value === 'boolean' ? value : undefined;
  if (typeof ref === 'string') return HEX.test(ref) ? (HEX.test(value) ? value : undefined) : safeText(value);
  if (Array.isArray(ref)) {
    if (!Array.isArray(value)) return undefined;
    return value.slice(0, 64).map((v) => matchShape(v, ref[0], depth + 1)).filter((v) => v !== undefined);
  }
  if (typeof ref === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const out = {};
    for (const k of Object.keys(ref)) {
      if (BAD_KEYS.has(k) || !Object.hasOwn(value, k)) continue;
      const v = matchShape(value[k], ref[k], depth + 1);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return undefined;
}

function safeText(v) {
  return typeof v === 'string' && v.length <= 400 && !/[<>"'`]/.test(v) ? v : undefined;
}
