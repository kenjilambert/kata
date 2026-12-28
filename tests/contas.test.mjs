// O servidor de contas inteiro, com um banco SQLite de verdade no lugar do D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync, sign, createSign, createHash, randomBytes } from 'node:crypto';
import { onRequestGet, onRequestPost } from '../functions/api/conta/[[rota]].js';
import { onRequest as gallery } from '../functions/api/galeria/[[rota]].js';
import { planSync } from '../src/core/account.js';

const SITE = 'https://kata.test';
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../servidor/contas.sql', import.meta.url), 'utf8'));
  const st = (sql, args = []) => ({
    bind: (...a) => st(sql, a.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v))),
    exec() {
      const q = db.prepare(sql);
      return q.columns().length ? q.all(...args) : (q.run(...args), []);
    },
    first: async function () { return this.exec()[0] ?? null; },
    all: async function () { return { results: this.exec() }; },
    run: async function () { return { results: this.exec(), meta: { size_after: 1000 } }; },
  });
  return { raw: db, prepare: (s) => st(s), batch: async (l) => { const out = []; for (const q of l) out.push(await q.all()); return out; } };
}
function person(env) {
  const jar = {};
  const go = async (fn, base, path, { method = 'GET', data, type = 'application/json', origin = SITE } = {}) => {
    const [p, q = ''] = path.split('?');
    const request = new Request(`${SITE}/api/${base}${p && '/' + p}${q && '?' + q}`, { method, body: data === undefined ? undefined : type === 'application/json' ? JSON.stringify(data) : data, headers: { 'Content-Type': type, Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(method === 'GET' ? {} : { Origin: origin }) } });
    const r = await fn({ request, env, params: { rota: p ? p.split('/') : undefined } });
    for (const c of r.headers.getSetCookie()) { const [, k, v] = c.match(/^([^=]+)=([^;]*)/); if (/Max-Age=0/.test(c)) delete jar[k]; else jar[k] = v; }
    return r;
  };
  return { jar, conta: (p, o) => go(o?.method === 'POST' ? onRequestPost : onRequestGet, 'conta', p, o), gal: (p, o) => go(gallery, 'galeria', p, o) };
}
// um aparelho de mentira: guarda a chave e assina como o navegador
function device() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = randomBytes(20);
  const b = (x) => Buffer.from(x).toString('base64url');
  const client = (type, challenge, origin = SITE) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const head = (flags, count) => { const h = Buffer.alloc(37); createHash('sha256').update('kata.test').digest().copy(h); h[32] = flags; h.writeUInt32BE(count, 33); return h; };
  return {
    create: (challenge, o = {}) => ({ id: b(id), nome: 'Teste', client: b(client('webauthn.create', challenge, o.origin)), auth: b(Buffer.concat([head(o.flags ?? 0x45, 0), Buffer.alloc(16), Buffer.from([0, id.length]), id, Buffer.from([0xa0])])), key: b(publicKey.export({ type: 'spki', format: 'der' })), alg: -7 }),
    get: (challenge, count = 0, o = {}) => { const c = client('webauthn.get', challenge, o.origin); const a = head(o.flags ?? 5, count); return { id: b(id), client: b(c), auth: b(a), sig: b(createSign('sha256').update(Buffer.concat([a, createHash('sha256').update(c).digest()])).sign(privateKey)) }; },
  };
}
const post = (data = {}) => ({ method: 'POST', data });
const challenge = async (p) => (await (await p.conta('desafio', post())).json()).desafio;
async function signUp(env) {
  const p = person(env);
  const dev = device();
  const r = await p.conta('criar', post(dev.create(await challenge(p))));
  assert.equal(r.status, 200);
  return { p, dev, set: r.headers.getSetCookie()[0] };
}

test('chave de acesso: cria, sai, entra e recusa o que não bate', async () => {
  const env = { CONTAS: d1() };
  const { p, dev, set } = await signUp(env);
  assert.match(set, /^__Host-kata=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax/);
  assert.deepEqual((await (await p.conta('')).json()).conta.vias, ['chave']);
  // no banco só fica o hash da sessão
  assert.notEqual(env.CONTAS.raw.prepare('SELECT id FROM sessao').get().id, p.jar['__Host-kata']);
  const old = p.jar['__Host-kata'];
  await p.conta('sair', post());
  assert.equal((await (await p.conta('')).json()).conta, null);
  const thief = person(env);
  thief.jar['__Host-kata'] = old;
  assert.equal((await thief.gal('')).status, 401);

  const c = await challenge(p);
  assert.equal((await p.conta('entrar', post(dev.get(c, 3)))).status, 200);
  assert.equal((await p.conta('entrar', post(dev.get(c, 4)))).status, 400, 'desafio usado duas vezes');
  assert.equal((await p.conta('entrar', post(dev.get(await challenge(p), 2)))).status, 400, 'contador pra trás');
  assert.equal((await p.conta('entrar', post(dev.get(await challenge(p), 9, { origin: 'https://outro.test' })))).status, 400, 'outro site');
  assert.equal((await p.conta('entrar', post(dev.get(await challenge(p), 9, { flags: 1 })))).status, 400, 'sem conferir a pessoa');
  assert.equal((await p.conta('entrar', post(dev.get('inventado', 9)))).status, 400, 'desafio inventado');
  const other = device().get(await challenge(p), 9);
  assert.equal((await p.conta('entrar', post({ ...other, id: dev.get('x').id }))).status, 400, 'assinado por outra chave');
  assert.equal((await p.conta('criar', post(device().create(await challenge(p), { flags: 0x41 })))).status, 400);
  assert.equal((await p.conta('sair', { ...post(), origin: 'https://outro.test' })).status, 403);
});

test('código curto: entra uma vez em outro aparelho', async () => {
  const env = { CONTAS: d1() };
  const { p } = await signUp(env);
  assert.equal((await person(env).conta('codigo', post())).status, 401);
  const { codigo } = await (await p.conta('codigo', post())).json();
  assert.match(codigo, /^[A-HJKMNP-Z2-9]{8}$/);
  const phone = person(env);
  assert.equal((await phone.conta('usar', post({ codigo: 'AAAA2222' }))).status, 400);
  assert.equal((await phone.conta('usar', post({ codigo: codigo.slice(0, 4).toLowerCase() + ' ' + codigo.slice(4) }))).status, 200);
  assert.equal((await phone.gal('')).status, 200);
  assert.equal((await person(env).conta('usar', post({ codigo }))).status, 400);
});

const piece = (n, photo) => ({ tab: 'studio', createdAt: 1790000000000 + n, snap: { layers: photo ? [{ src: 'photo:' + photo }] : [] }, thumb: '', ratio: 1 });
const uid = (n) => `studio.${1790000000000 + n}`;
const PH = 'ab'.repeat(10);
test('galeria: cada pessoa só vê o que é dela, e apagar vale em todo lugar', async () => {
  const env = { CONTAS: d1() };
  const a = (await signUp(env)).p;
  const b = (await signUp(env)).p;
  assert.equal((await person(env).gal('')).status, 401);
  assert.equal((await a.gal('foto/' + PH, { method: 'PUT', data: new Uint8Array([1, 2, 3]), type: 'image/webp' })).status, 200);
  assert.equal((await a.gal('foto/' + PH, { method: 'PUT', data: 'x', type: 'text/html' })).status, 415);
  assert.equal((await a.gal('peca/' + uid(1), { method: 'PUT', data: piece(1, PH) })).status, 200);
  assert.equal((await a.gal('peca/' + uid(2), { method: 'PUT', data: piece(1) })).status, 400, 'número que não é o da peça');
  assert.equal((await a.gal('peca/' + uid(3), { method: 'PUT', data: { ...piece(3), snap: { x: 'a'.repeat(2e6) } } })).status, 413);
  assert.equal((await b.gal('peca/' + uid(1))).status, 404);
  assert.equal((await b.gal('foto/' + PH)).status, 404);
  assert.deepEqual((await (await b.gal('')).json()).pecas, []);
  assert.deepEqual(await (await a.gal('peca/' + uid(1))).json(), piece(1, PH));
  assert.equal((await (await a.gal('foto/' + PH)).arrayBuffer()).byteLength, 3);
  await b.gal('peca/' + uid(1), { method: 'DELETE' });
  assert.equal((await a.gal('peca/' + uid(1))).status, 200);
  await a.gal('peca/' + uid(1), { method: 'DELETE' });
  const list = await (await a.gal('')).json();
  assert.deepEqual([list.pecas, list.apagadas, list.fotos, list.usado], [[], [uid(1)], [], 0]);
  await a.gal('peca/' + uid(1), { method: 'PUT', data: piece(1) });
  assert.deepEqual((await (await a.gal('')).json()).pecas, [], 'apagada não volta');
  await a.conta('apagar', post());
  assert.equal((await a.gal('')).status, 401);
  for (const t of ['conta', 'acesso', 'sessao', 'peca']) assert.equal(env.CONTAS.raw.prepare(`SELECT count(*) n FROM ${t}`).get().n, 1, t);
});

test('redes: só aparecem com segredo, e o pedido tem que voltar pro mesmo navegador', async () => {
  const env = { CONTAS: d1(), GOOGLE_ID: 'g', FACEBOOK_ID: 'f', FACEBOOK_SEGREDO: 's', APPLE_ID: 'a', APPLE_TIME: 't', APPLE_CHAVE_ID: 'k', APPLE_CHAVE: generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }) };
  assert.deepEqual((await (await person({ CONTAS: env.CONTAS }).conta('')).json()).redes, []);
  assert.equal((await person({ CONTAS: env.CONTAS }).conta('ir/google')).status, 404);
  let sub = '1001';
  let nonce = '';
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const fake = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const badge = (key = rsa, more = {}) => {
    const t = `${part({ alg: 'RS256', kid: 'k1' })}.${part({ iss: 'https://accounts.google.com', aud: 'g', exp: Date.now() / 1000 + 60, nonce, sub, given_name: '<b>Ana</b>', ...more })}`;
    return `${t}.${sign('RSA-SHA256', Buffer.from(t), key.privateKey).toString('base64url')}`;
  };
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => {
    if (String(u).includes('/certs')) return Response.json({ keys: [{ ...rsa.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] });
    const iss = String(u).includes('apple') ? 'https://appleid.apple.com' : 'https://accounts.google.com';
    const c = { iss, aud: iss.includes('apple') ? 'a' : 'g', exp: Date.now() / 1000 + 60, nonce, sub, given_name: '<b>Ana</b>' };
    return Response.json(String(u).includes('/me?') ? { id: sub, first_name: 'Ana' } : { access_token: 'x', id_token: `a.${Buffer.from(JSON.stringify(c)).toString('base64url')}.c` });
  };
  const enter = async (p, via) => {
    const to = new URL((await p.conta('ir/' + via)).headers.get('Location'));
    nonce = to.searchParams.get('nonce');
    if (via === 'google') return p.conta('volta/google', post({ state: to.searchParams.get('state'), cracha: badge() }));
    return p.conta(`volta/${via}?code=1&state=${to.searchParams.get('state')}`);
  };
  const how = async (r) => {
    const t = await r.text();
    return (t.match(/"como":"(\w+)"/) || t.match(/end\('(\w+)'\)/))[1];
  };
  try {
    const p = person(env);
    assert.equal(await how(await enter(p, 'google')), 'criou');
    const me = (await (await p.conta('')).json()).conta;
    assert.equal(me.nome.includes('<'), false);
    sub = '2002';
    assert.equal(await how(await enter(p, 'facebook')), 'somou');
    assert.equal(await how(await enter(p, 'apple')), 'somou');
    const again = person(env);
    assert.equal(await how(await enter(again, 'facebook')), 'entrou');
    assert.equal((await (await again.conta('')).json()).conta.id, me.id);
    sub = '3003';
    const q = person(env);
    assert.equal(await how(await enter(q, 'google')), 'criou');
    sub = '2002';
    assert.equal(await how(await enter(q, 'apple')), 'outra');
    // endereço de volta aberto em outro navegador
    const x = person(env);
    const to = new URL((await x.conta('ir/google')).headers.get('Location'));
    const y = person(env);
    assert.equal(await how(await y.conta('volta/google', post({ state: to.searchParams.get('state'), cracha: badge() }))), 'falhou');
    nonce = 'outro';
    assert.equal(await how(await x.conta('volta/google', post({ state: to.searchParams.get('state'), cracha: badge() }))), 'falhou');
    // assinatura de outro, crachá de outro site e crachá vencido
    for (const [key, more] of [[fake, {}], [rsa, { aud: 'outro' }], [rsa, { exp: 1 }]]) {
      const z = person(env);
      const at = new URL((await z.conta('ir/google')).headers.get('Location'));
      nonce = at.searchParams.get('nonce');
      assert.equal(await how(await z.conta('volta/google', post({ state: at.searchParams.get('state'), cracha: badge(key, more) }))), 'falhou');
      assert.equal((await (await z.conta('')).json()).conta, null);
    }
    assert.match(await (await x.conta('volta/google')).text(), /location\.hash/);
  } finally {
    globalThis.fetch = real;
  }
});

test('código por email: entra, soma, limita e não guarda o email', async (t) => {
  const env = { CONTAS: d1() };
  assert.equal((await person(env).conta('carta', post({ email: 'a@b.co' }))).status, 404, 'sem segredo não existe');
  env.RESEND_CHAVE = 'colou errado';
  assert.equal((await (await person(env).conta('')).json()).email, false, 'chave torta não liga o botão');
  env.RESEND_CHAVE = '\u0016re_abcdefgh_1234567890\r\n';
  const sent = [];
  let status = 200;
  t.mock.method(globalThis, 'fetch', async (url, o) => (sent.push({ url, ...JSON.parse(o.body), auth: o.headers.Authorization }), new Response('{}', { status })));
  const later = (s = 60) => env.CONTAS.raw.prepare('UPDATE carta SET quando = quando - ?').run(s);
  const last = () => sent.at(-1).text.match(/\d{6}/)[0];
  const wrong = () => String((+last() + 1) % 1e6).padStart(6, '0');
  const p = person(env);
  assert.equal((await (await p.conta('')).json()).email, true);
  for (const bad of ['', 'a', 'a@b', 'a b@c.co', 'a@b.co,c@d.co', 'a@b.co\r\nBcc: x@y.co']) assert.equal((await p.conta('carta', post({ email: bad }))).status, 400, bad);
  assert.equal(sent.length, 0);
  const how = async (who, codigo) => (await (await who.conta('abrir', post({ codigo }))).json()).como;
  assert.equal((await p.conta('carta', post({ email: ' Ana@Exemplo.com ' }))).status, 200);
  assert.deepEqual([sent[0].url, sent[0].to, sent[0].auth], ['https://api.resend.com/emails', ['ana@exemplo.com'], 'Bearer re_abcdefgh_1234567890']);
  assert.ok(sent[0].html.includes(last()) && sent[0].subject.includes(last()));
  assert.equal((await p.conta('carta', post({ email: 'ana@exemplo.com' }))).status, 429, 'cedo demais');
  // outro navegador não usa o código, nem sabendo ele
  assert.equal((await person(env).conta('abrir', post({ codigo: last() }))).status, 400);
  assert.equal(await how(p, wrong()), undefined);
  assert.equal(await how(p, last()), 'criou');
  assert.deepEqual((await (await p.conta('')).json()).conta.vias, ['email']);
  assert.ok(!JSON.stringify(['conta', 'acesso', 'carta', 'sessao'].map((x) => env.CONTAS.raw.prepare(`SELECT * FROM ${x}`).all())).includes('ana'), 'nada do email no banco');
  assert.equal(await how(p, last()), undefined, 'uma vez só');
  // de novo, em outro aparelho: a mesma conta
  later();
  const q = person(env);
  await q.conta('carta', post({ email: 'ana@exemplo.com' }));
  assert.equal(await how(q, last()), 'entrou');
  assert.equal(env.CONTAS.raw.prepare('SELECT count(*) n FROM conta').get().n, 1);
  // cinco erros travam o código certo
  later();
  const r = person(env);
  await r.conta('carta', post({ email: 'ana@exemplo.com' }));
  for (let i = 0; i < 5; i++) await how(r, wrong());
  assert.equal(await how(r, last()), undefined, 'travou');
  // vencido
  later();
  await r.conta('carta', post({ email: 'ana@exemplo.com' }));
  later(601);
  assert.equal(await how(r, last()), undefined, 'venceu');
  // soma a quem já entrou, mas não rouba a de outra pessoa
  const { p: key } = await signUp(env);
  await key.conta('carta', post({ email: 'bia@exemplo.com' }));
  assert.equal(await how(key, last()), 'somou');
  assert.deepEqual((await (await key.conta('')).json()).conta.vias.sort(), ['chave', 'email']);
  await key.conta('carta', post({ email: 'ana@exemplo.com' }));
  assert.equal(await how(key, last()), 'outra');
  // saiu no meio do caminho: não vale mais
  later();
  await key.conta('carta', post({ email: 'cadu@exemplo.com' }));
  await key.conta('sair', post());
  assert.equal(await how(key, last()), undefined);
  // o envio falhou: a pessoa fica sabendo
  status = 500;
  assert.equal((await r.conta('carta', post({ email: 'duda@exemplo.com' }))).status, 500);
  status = 200;
  // limites do dia, e a limpeza depois dele
  for (let i = 0; i < 20; i++) (later(), await r.conta('carta', post({ email: 'eva@exemplo.com' })));
  assert.equal(sent.filter((m) => m.to[0] === 'eva@exemplo.com').length, 6);
  const total = sent.length;
  for (let i = 0; i < 20; i++) await r.conta('carta', post({ email: `f${i}@exemplo.com` }));
  assert.ok(sent.length - total < 15, 'o mesmo endereço não manda pra todo mundo');
  later(86401);
  assert.equal((await r.conta('carta', post({ email: 'eva@exemplo.com' }))).status, 200);
  assert.equal(env.CONTAS.raw.prepare('SELECT count(*) n FROM carta').get().n, 1);
});

test('juntar galerias: nada se perde, apagada não volta, e a de outra pessoa não sobe', () => {
  const p = planSync({ here: ['a', 'b', 'c', 'z'], there: ['b', 'd', 'e'], dead: ['c'], joined: ['b', 'c'], foreign: ['z'], toDelete: ['e'] });
  assert.deepEqual([p.up, p.down, p.drop, p.kill], [['a'], ['d'], ['c'], ['e']]);
});

test('programa de computador: só entra depois do sim no site, uma vez, com o segredo certo', async () => {
  const env = { CONTAS: d1() };
  const { p } = await signUp(env);
  const app = person(env);
  const secret = randomBytes(32).toString('base64url');
  const marca = createHash('sha256').update(secret).digest('base64url');
  const tryIt = async (who, segredo = secret) => (await (await who.conta('ligar', post({ segredo }))).json()).ok;
  assert.equal(await tryIt(app), false, 'antes do sim');
  assert.equal((await app.conta('autorizar', post({ marca }))).status, 401, 'sem conta não confirma');
  assert.equal((await p.conta('autorizar', { ...post({ marca }), origin: 'https://mau.test' })).status, 403);
  assert.equal((await p.conta('autorizar', post({ marca }))).status, 200);
  assert.equal(await tryIt(person(env), marca), false, 'quem só viu o endereço não entra');
  assert.equal(await tryIt(app), true);
  const me = (await (await p.conta('')).json()).conta.id;
  assert.equal((await (await app.conta('')).json()).conta.id, me);
  assert.equal(await tryIt(person(env)), false, 'vale uma vez');
});
