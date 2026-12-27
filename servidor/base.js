// O que as rotas de conta e de galeria dividem: respostas, sessão e números.
const enc = new TextEncoder();
export const now = () => Math.floor(Date.now() / 1000);
export const DAY = 86400;
const LIFE = 90 * DAY;

export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const random = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));
export const sha256 = (v) => crypto.subtle.digest('SHA-256', typeof v === 'string' ? enc.encode(v) : v);

const PRIVATE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...PRIVATE, ...headers } });
export const fail = (status, erro) => json({ erro }, status);

/** Erro com resposta certa: throw new Stop(400, 'motivo') */
export class Stop extends Error {
  constructor(status, why) {
    super(why);
    this.status = status;
  }
}
export async function answer(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof Stop) return fail(err.status, err.message);
    console.error('conta', err.stack || err.message);
    return fail(500, 'servidor');
  }
}

/** Só o próprio site muda coisas aqui. */
export function sameSite(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) throw new Stop(403, 'origem');
}
export async function body(request, max = 20000) {
  if (+request.headers.get('Content-Length') > max) throw new Stop(413, 'grande');
  const raw = await request.text();
  if (raw.length > max) throw new Stop(413, 'grande');
  try {
    const d = JSON.parse(raw);
    if (d && typeof d === 'object') return d;
  } catch {}
  throw new Stop(400, 'corpo');
}

// ---- cookies ----
// __Host-: só https, só este endereço, e o JavaScript da página não lê
export const cookie = (name, value, age) => `__Host-${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
export function readCookie(request, name) {
  const all = request.headers.get('Cookie') || '';
  for (const c of all.split(/;\s*/)) if (c.startsWith(`__Host-${name}=`)) return c.slice(name.length + 8);
  return '';
}

// ---- sessão: o navegador tem o segredo, o banco só o hash dele ----
export async function openSession(db, conta) {
  const key = random();
  await db.prepare('INSERT INTO sessao (id, conta, ate) VALUES (?, ?, ?)').bind(b64u(await sha256(key)), conta, now() + LIFE).run();
  return cookie('kata', key, LIFE);
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, que se confundem
export function shortCode() {
  let s = '';
  while (s.length < 8) for (const n of crypto.getRandomValues(new Uint8Array(12))) if (n < 248 && s.length < 8) s += LETTERS[n % 31];
  return s;
}
/** Quem usa sempre não precisa entrar de novo: perto do fim, a sessão renova. */
export async function renew(db, request) {
  const key = readCookie(request, 'kata');
  const id = b64u(await sha256(key));
  const row = await db.prepare('SELECT ate FROM sessao WHERE id = ?').bind(id).first();
  if (!row || row.ate > now() + LIFE - 30 * DAY) return {};
  await db.prepare('UPDATE sessao SET ate = ? WHERE id = ?').bind(now() + LIFE, id).run();
  return { 'Set-Cookie': cookie('kata', key, LIFE) };
}
export async function whoIs(db, request) {
  const key = readCookie(request, 'kata');
  if (!/^[\w-]{43}$/.test(key)) return null;
  const id = b64u(await sha256(key));
  const row = await db.prepare('SELECT c.id, c.nome FROM sessao s JOIN conta c ON c.id = s.conta WHERE s.id = ? AND s.ate > ?').bind(id, now()).first();
  return row ? { ...row, sessao: id } : null;
}
export async function mustBe(db, request) {
  const me = await whoIs(db, request);
  if (!me) throw new Stop(401, 'entrar');
  return me;
}

// ---- desafios: valem uma vez só, por dez minutos ----
/** Freio: conta pedidos de um mesmo lugar numa janela de tempo, e some com ela. */
export async function brake(db, kind, request, most, secs) {
  const t = now();
  const slot = Math.floor(t / secs);
  // embaralhado com a janela: não sobra o endereço, e o número muda toda vez
  const who = request ? b64u(await sha256(['freio', kind, slot, request.headers.get('CF-Connecting-IP') || ''].join('\n'))) : 'todos';
  const row = await db.prepare("INSERT INTO desafio (id, dados, ate) VALUES (?, '1', ?) ON CONFLICT (id) DO UPDATE SET dados = CAST(dados AS INTEGER) + 1 RETURNING CAST(dados AS INTEGER) n").bind(`freio:${kind}:${slot}:${who}`, (slot + 1) * secs).first();
  if (row.n > most) throw new Stop(429, 'cheio');
}
export async function putChallenge(db, id, data, request) {
  const t = now();
  if (request) await brake(db, 'desafio', request, 60, 600);
  const { n } = await db.prepare("SELECT count(*) n FROM desafio WHERE ate > ? AND id NOT LIKE 'freio:%'").bind(t).first();
  if (n > 20000) throw new Stop(429, 'cheio');
  await db.batch([db.prepare('DELETE FROM desafio WHERE ate <= ?').bind(t), db.prepare('INSERT INTO desafio (id, dados, ate) VALUES (?, ?, ?)').bind(id, JSON.stringify(data), t + 600)]);
}
export async function takeChallenge(db, id) {
  const row = await db.prepare('DELETE FROM desafio WHERE id = ? AND ate > ? RETURNING dados').bind(String(id).slice(0, 100), now()).first();
  if (!row) throw new Stop(400, 'desafio');
  return JSON.parse(row.dados);
}

const cleanName = (v) => String(v ?? '').replace(/[\p{C}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
export { cleanName };
export async function newAccount(db, name) {
  const t = now();
  const { n } = await db.prepare('SELECT count(*) n FROM conta WHERE criada > ?').bind(t - 3600).first();
  if (n >= 500) throw new Stop(429, 'cheio');
  const id = random(16);
  return { id, make: db.prepare('INSERT INTO conta (id, nome, criada) VALUES (?, ?, ?)').bind(id, cleanName(name) || 'Kata', t) };
}
