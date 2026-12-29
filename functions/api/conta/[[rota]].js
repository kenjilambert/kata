// Contas do Kata: quem é, entrar, criar, sair e apagar. A lógica mora em
// servidor/ (base, chave e redes).
import { answer, sameSite, body, json, Stop, whoIs, mustBe, openSession, cookie, readCookie, random, putChallenge, takeChallenge, newAccount, cleanName, now, b64u, sha256, shortCode, renew } from '../../../servidor/base.js';
import { ALGS, checkNew, checkLogin, challengeOf } from '../../../servidor/chave.js';
import { NETS, ready } from '../../../servidor/redes.js';
import { mailOn, cleanMail, sendLetter, openLetter, sweep } from '../../../servidor/carta.js';

const go = (to, ...cookies) => {
  const h = new Headers({ Location: to, 'Cache-Control': 'no-store' });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(null, { status: 302, headers: h });
};
// a rede abre numa janelinha, pra arte aberta não se perder: ela avisa a página
// do Kata e se fecha. Se abriu na própria página, volta pro site.
const page = (script, ...cookies) => {
  const nonce = random(16);
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': `default-src 'none'; connect-src 'self'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'` });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kata</title><style nonce="${nonce}">body{margin:0;background:#0a0a0a;color:#f1eec0;font:700 20px system-ui;display:grid;place-items:center;height:100vh}a{color:inherit}</style><a href="/">Kata</a><script nonce="${nonce}">const end=(how)=>{new BroadcastChannel('kata-conta').postMessage(how);window.close();setTimeout(()=>location.replace('/?conta='+how),400)};${script}</script>`, { headers: h });
};
const done = (how, ...cookies) => page(`end('${how}')`, ...cookies);
// o crachá chega depois do #: a página tira ele do endereço e entrega ao servidor
const relay = () =>
  page("const q=new URLSearchParams(location.hash.slice(1));history.replaceState(null,'',location.pathname);fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state:q.get('state'),cracha:q.get('id_token')})}).then((r)=>r.json()).then((d)=>end(/^[a-z]+$/.test(d.como)?d.como:'falhou'),()=>end('falhou'))");
const viasOf = async (db, id) => (await db.prepare('SELECT via FROM acesso WHERE conta = ?').bind(id).all()).results.map((r) => r.via);

const GET = {
  async ''({ request, env, waitUntil }) {
    if (mailOn(env)) waitUntil?.(sweep(env.CONTAS).catch(() => {}));
    const me = await whoIs(env.CONTAS, request);
    return json({ conta: me && { id: me.id, nome: me.nome, vias: await viasOf(env.CONTAS, me.id) }, redes: ready(env), email: mailOn(env) }, 200, me ? await renew(env.CONTAS, request) : {});
  },
  async ir({ request, env }, via) {
    if (!Object.hasOwn(NETS, via) || !ready(env).includes(via)) throw new Stop(404, 'rede');
    const p = { via, state: random(), nonce: random(), back: `${new URL(request.url).origin}/api/conta/volta/${via}` };
    p.de = (await whoIs(env.CONTAS, request))?.id || ''; // já entrou: soma a rede à conta
    await putChallenge(env.CONTAS, 'rede:' + p.state, p, request);
    return go(NETS[via].go(env, p), cookie('ida', p.state, 600));
  },
  async volta(ctx, via) {
    if (Object.hasOwn(NETS, via) && NETS[via].token) return relay();
    const q = new URL(ctx.request.url).searchParams;
    const [how, ...cookies] = await finish(ctx, via, q.get('state'), q.get('code'));
    return done(how, ...cookies);
  },
};
/** A pessoa provou quem é: soma à conta aberta, entra ou cria. [como, cookies] */
async function enter(db, request, from, via, sub, name) {
  const had = await db.prepare('SELECT conta FROM acesso WHERE via = ? AND sub = ?').bind(via, sub).first();
  if (from) {
    const me = await whoIs(db, request);
    if (me?.id !== from) throw new Stop(400, 'rede');
    if (had && had.conta !== me.id) return ['outra'];
    if (!had) await link(db, me.id, via, sub).run();
    return ['somou'];
  }
  let id = had?.conta;
  if (!id) {
    const a = await newAccount(db, name);
    await db.batch([a.make, link(db, a.id, via, sub)]);
    id = a.id;
  }
  return [had ? 'entrou' : 'criou', await openSession(db, id)];
}
/** Fecha a ida à rede: [como terminou, cookies]. proof é o código ou o crachá. */
async function finish({ request, env }, via, state, proof) {
  const off = cookie('ida', '', 0);
  try {
    // o pedido tem que ter saído deste mesmo navegador
    if (!state || state !== readCookie(request, 'ida')) throw new Stop(400, 'rede');
    const p = await takeChallenge(env.CONTAS, 'rede:' + state);
    if (p.via !== via) throw new Stop(400, 'rede');
    if (!proof) return ['desistiu', off];
    const { sub, name } = await NETS[via].who(env, proof, p);
    const [how, ...cookies] = await enter(env.CONTAS, request, p.de, via, sub, name);
    return [how, off, ...cookies];
  } catch (err) {
    if (!(err instanceof Stop)) console.error('volta', err.stack || err.message);
    return ['falhou', off];
  }
}
const link = (db, conta, via, sub, key = null, alg = null, count = 0) => db.prepare('INSERT INTO acesso (via, sub, conta, chave, alg, contador, criado) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(via, sub, conta, key, alg, count, now());

const ended = (how, cookies) => {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(JSON.stringify({ como: how }), { headers: h });
};
const POST = {
  async volta(ctx, via) {
    if (!Object.hasOwn(NETS, via) || !NETS[via].token || !ready(ctx.env).includes(via)) throw new Stop(404, 'rede');
    const d = await body(ctx.request);
    const [how, ...cookies] = await finish(ctx, via, String(d.state || ''), String(d.cracha || ''));
    return ended(how, cookies);
  },
  // código por email: o pedido fica preso a este navegador por um cookie
  async carta({ request, env }) {
    if (!mailOn(env)) throw new Stop(404, 'rede');
    const d = await body(request);
    const id = await sendLetter(env, { mail: cleanMail(d.email), lang: ['en', 'ja'].includes(d.lingua) ? d.lingua : 'pt', from: (await whoIs(env.CONTAS, request))?.id || '', ip: request.headers.get('CF-Connecting-IP') });
    return json({ ok: true }, 200, { 'Set-Cookie': cookie('carta', id, 600) });
  },
  async abrir({ request, env }) {
    if (!mailOn(env)) throw new Stop(404, 'rede');
    const { sub, from } = await openLetter(env.CONTAS, readCookie(request, 'carta'), (await body(request)).codigo);
    const [how, ...cookies] = await enter(env.CONTAS, request, from, 'email', sub);
    return ended(how, [cookie('carta', '', 0), ...cookies]);
  },
  // o começo dos dois caminhos da chave de acesso
  async desafio({ request, env }) {
    const id = random();
    await putChallenge(env.CONTAS, 'chave:' + id, {}, request);
    return json({ desafio: id, site: new URL(request.url).hostname, algs: ALGS });
  },
  async criar({ request, env }) {
    const d = await body(request);
    const db = env.CONTAS;
    const challenge = challengeOf(d.client);
    await takeChallenge(db, 'chave:' + challenge);
    const k = await checkNew(new URL(request.url), d, challenge);
    const me = await whoIs(db, request);
    if (await db.prepare('SELECT 1 FROM acesso WHERE via = ? AND sub = ?').bind('chave', k.id).first()) throw new Stop(409, 'existe');
    if (me) {
      if ((await viasOf(db, me.id)).length >= 12) throw new Stop(400, 'muitas');
      await link(db, me.id, 'chave', k.id, k.key, k.alg, k.count).run();
      return json({ ok: true });
    }
    const a = await newAccount(db, d.nome);
    await db.batch([a.make, link(db, a.id, 'chave', k.id, k.key, k.alg, k.count)]);
    return json({ ok: true }, 200, { 'Set-Cookie': await openSession(db, a.id) });
  },
  async entrar({ request, env }) {
    const d = await body(request);
    const db = env.CONTAS;
    const challenge = challengeOf(d.client);
    await takeChallenge(db, 'chave:' + challenge);
    const saved = await db.prepare("SELECT conta, chave, alg, contador FROM acesso WHERE via = 'chave' AND sub = ?").bind(String(d.id).slice(0, 1400)).first();
    if (!saved) throw new Stop(404, 'desconhecida');
    const count = await checkLogin(new URL(request.url), d, challenge, saved);
    await db.prepare("UPDATE acesso SET contador = ? WHERE via = 'chave' AND sub = ?").bind(count, d.id).run();
    return json({ ok: true }, 200, { 'Set-Cookie': await openSession(db, saved.conta) });
  },
  // um código curto pra entrar em outro aparelho: vale dez minutos e uma vez
  async codigo({ request, env }) {
    const me = await mustBe(env.CONTAS, request);
    const code = shortCode();
    await putChallenge(env.CONTAS, 'codigo:' + b64u(await sha256(code)), { conta: me.id }, request);
    return json({ codigo: code });
  },
  async usar({ request, env }) {
    const code = String((await body(request)).codigo).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const bad = new Stop(400, 'codigo');
    if (code.length !== 8) throw bad;
    const p = await takeChallenge(env.CONTAS, 'codigo:' + b64u(await sha256(code))).catch((err) => {
      throw err instanceof Stop ? bad : err;
    });
    if (!(await env.CONTAS.prepare('SELECT 1 FROM conta WHERE id = ?').bind(p.conta).first())) throw bad;
    return json({ ok: true }, 200, { 'Set-Cookie': await openSession(env.CONTAS, p.conta) });
  },
  // o programa de computador: ele abre o site com o resumo de um segredo só dele;
  // quem está no site confirma, e o programa troca o segredo por uma sessão
  async autorizar({ request, env }) {
    const me = await mustBe(env.CONTAS, request);
    const { marca } = await body(request);
    if (!/^[\w-]{43}$/.test(marca)) throw new Stop(400, 'corpo');
    await putChallenge(env.CONTAS, 'programa:' + marca, { conta: me.id }, request);
    return json({ ok: true });
  },
  async ligar({ request, env }) {
    const { segredo } = await body(request);
    if (!/^[\w-]{43}$/.test(segredo)) throw new Stop(400, 'corpo');
    const p = await takeChallenge(env.CONTAS, 'programa:' + b64u(await sha256(segredo))).catch((err) => {
      if (err instanceof Stop) return null;
      throw err;
    });
    if (!p || !(await env.CONTAS.prepare('SELECT 1 FROM conta WHERE id = ?').bind(p.conta).first())) return json({ ok: false });
    return json({ ok: true }, 200, { 'Set-Cookie': await openSession(env.CONTAS, p.conta) });
  },
  async nome({ request, env }) {
    const me = await mustBe(env.CONTAS, request);
    const name = cleanName((await body(request)).nome);
    if (!name) throw new Stop(400, 'nome');
    await env.CONTAS.prepare('UPDATE conta SET nome = ? WHERE id = ?').bind(name, me.id).run();
    return json({ nome: name });
  },
  async sair({ request, env }) {
    const me = await whoIs(env.CONTAS, request);
    if (me) await env.CONTAS.prepare('DELETE FROM sessao WHERE id = ? OR ate <= ?').bind(me.sessao, now()).run();
    return json({ ok: true }, 200, { 'Set-Cookie': cookie('kata', '', 0) });
  },
  async apagar({ request, env }) {
    const db = env.CONTAS;
    const me = await mustBe(db, request);
    await db.batch(['peca', 'foto', 'acesso', 'sessao', 'carta'].map((t) => db.prepare(`DELETE FROM ${t} WHERE conta = ?`).bind(me.id)).concat(db.prepare('DELETE FROM conta WHERE id = ?').bind(me.id)));
    return json({ ok: true }, 200, { 'Set-Cookie': cookie('kata', '', 0) });
  },
};

const pick = (table, ctx) => {
  const [name = '', arg = ''] = ctx.params.rota || [];
  if (!Object.hasOwn(table, name)) throw new Stop(404, 'rota');
  return table[name](ctx, arg);
};
export const onRequestGet = (ctx) => answer(() => pick(GET, ctx));
export const onRequestPost = (ctx) => answer(() => (sameSite(ctx.request), pick(POST, ctx)));
