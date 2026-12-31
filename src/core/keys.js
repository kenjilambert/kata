// O nome das teclas muda no Mac: Ctrl é Cmd e Alt é Option.
export const IS_MAC = /Mac|iP/.test(globalThis.navigator?.platform || '');
export const macKeys = (s, mac = IS_MAC) => (mac && s ? s.replace(/\bCtrl\b/g, 'Cmd').replace(/\bAlt\b/g, 'Option') : s);
/** Troca dentro de um dicionário inteiro. */
export function macWords(o, mac = IS_MAC) {
  if (mac)
    for (const k of Object.keys(o)) {
      if (typeof o[k] === 'string') o[k] = macKeys(o[k], true);
      else if (o[k] && typeof o[k] === 'object') macWords(o[k], true);
    }
  return o;
}
