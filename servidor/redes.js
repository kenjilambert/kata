// Entrar com Google, Facebook e Apple. Cada botão só aparece no site quando as
// chaves dele existem no Cloudflare (ver servidor/LEIAME.md).
// Pedimos o mínimo: um número que identifica a pessoa e, quando dá, o nome.
import { b64u, unb64u, now, Stop } from './base.js';

const text = (o) => new URLSearchParams(o);
const claims = (token) => {
  try {
    return JSON.parse(new TextDecoder().decode(unb64u(token.split('.')[1])));
  } catch {
    throw new Stop(502, 'rede');
  }
};
async function ask(url, init) {
  const r = await fetch(url, init);
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) {
    console.error('rede', new URL(url).hostname, r.status, d?.error?.type || d?.error || '');
    throw new Stop(502, 'rede');
  }
  return d;
}
const post = (url, o) => ask(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: text(o) });

// o crachá veio direto do servidor da rede ou com assinatura já conferida: vê dono, prazo e
// se é resposta a ESTE pedido
function idOf(d, iss, aud, nonce) {
  const c = claims(String(d.id_token || ''));
  if (!iss.includes(c.iss) || c.aud !== aud || !(c.exp > now()) || c.nonce !== nonce || !c.sub) throw new Stop(502, 'rede');
  return c;
}

/** O segredo da Apple é um crachá assinado na hora com a chave .p8 */
async function appleSecret(env) {
  const pem = env.APPLE_CHAVE.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const t = now();
  const head = `${part({ alg: 'ES256', kid: env.APPLE_CHAVE_ID })}.${part({ iss: env.APPLE_TIME, iat: t, exp: t + 300, aud: 'https://appleid.apple.com', sub: env.APPLE_ID })}`;
  return `${head}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head)))}`;
}

// O Google entrega o crachá ao navegador, assinado: conferimos a assinatura com
// as chaves públicas dele. Assim só o ID, que é público, precisa existir aqui.
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
let certs = { keys: [], at: 0 };
async function googleKey(kid) {
  const find = () => certs.keys.find((k) => k.kid === kid && k.kty === 'RSA');
  const age = now() - certs.at;
  // chave nova aparece de tempos em tempos; crachá falso não vira enxurrada de pedidos
  if (age > 3600 || (!find() && age > 60)) certs = { keys: (await ask(CERTS)).keys || [], at: now() };
  return find();
}
async function signedByGoogle(token) {
  const bad = new Stop(400, 'rede');
  const [head, load, sig, more] = String(token).split('.');
  if (!head || !load || !sig || more !== undefined || token.length > 6000) throw bad;
  let h;
  let raw;
  try {
    h = JSON.parse(new TextDecoder().decode(unb64u(head)));
    raw = unb64u(sig);
  } catch {
    throw bad;
  }
  const jwk = h.alg === 'RS256' && (await googleKey(h.kid));
  if (!jwk) throw bad;
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, raw, new TextEncoder().encode(`${head}.${load}`)))) throw bad;
}

const FB = 'https://graph.facebook.com/v23.0';
export const NETS = {
  google: {
    needs: ['GOOGLE_ID'],
    token: true, // volta no # do endereço, que só o navegador vê
    go: (env, p) => `https://accounts.google.com/o/oauth2/v2/auth?${text({ client_id: env.GOOGLE_ID, redirect_uri: p.back, response_type: 'id_token', scope: 'openid profile', state: p.state, nonce: p.nonce, prompt: 'select_account' })}`,
    async who(env, token, p) {
      await signedByGoogle(token);
      const c = idOf({ id_token: token }, ['https://accounts.google.com', 'accounts.google.com'], env.GOOGLE_ID, p.nonce);
      return { sub: c.sub, name: c.given_name || c.name };
    },
  },
  apple: {
    needs: ['APPLE_ID', 'APPLE_TIME', 'APPLE_CHAVE_ID', 'APPLE_CHAVE'],
    // sem pedir nome nem email a Apple devolve pela barra de endereço, como as outras
    go: (env, p) => `https://appleid.apple.com/auth/authorize?${text({ client_id: env.APPLE_ID, redirect_uri: p.back, response_type: 'code', response_mode: 'query', state: p.state, nonce: p.nonce })}`,
    async who(env, code, p) {
      const d = await post('https://appleid.apple.com/auth/token', { client_id: env.APPLE_ID, client_secret: await appleSecret(env), code, grant_type: 'authorization_code', redirect_uri: p.back });
      return { sub: idOf(d, ['https://appleid.apple.com'], env.APPLE_ID, p.nonce).sub, name: '' };
    },
  },
  facebook: {
    needs: ['FACEBOOK_ID', 'FACEBOOK_SEGREDO'],
    go: (env, p) => `https://www.facebook.com/v23.0/dialog/oauth?${text({ client_id: env.FACEBOOK_ID, redirect_uri: p.back, response_type: 'code', scope: 'public_profile', state: p.state })}`,
    async who(env, code, p) {
      const d = await post(`${FB}/oauth/access_token`, { client_id: env.FACEBOOK_ID, client_secret: env.FACEBOOK_SEGREDO, code, redirect_uri: p.back });
      const me = await ask(`${FB}/me?fields=id,first_name`, { headers: { Authorization: `Bearer ${d.access_token}` } });
      if (!/^\d+$/.test(me.id)) throw new Stop(502, 'rede');
      return { sub: me.id, name: me.first_name };
    },
  },
};
export const ready = (env) => Object.keys(NETS).filter((k) => NETS[k].needs.every((n) => env[n]));
