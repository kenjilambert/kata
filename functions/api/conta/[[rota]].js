// Contas do Kata: quem é, entrar, criar, sair e apagar. A lógica mora em
// servidor/ (base, chave e redes).
import { answer, sameSite, body, json, Stop, whoIs, mustBe, openSession, cookie, readCookie, random, putChallenge, takeChallenge, newAccount, cleanName, now, b64u, sha256, shortCode, renew } from '../../../servidor/base.js';
import { ALGS, checkNew, checkLogin, challengeOf } from '../../../servidor/chave.js';
import { NETS, ready, proofOf } from '../../../servidor/redes.js';

const go = (to, ...cookies) => {
  const h = new Headers({ Location: to, 'Cache-Control': 'no-store' });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(null, { status: 302, headers: h });
};
// a rede abre numa janelinha, pra arte aberta não se perder: ela avisa a página
// do Kata e se fecha. Se abriu na própria página, volta pro site.
const done = (how, ...cookies) => {
  const nonce = random(16);
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'` });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kata</title><style nonce="${nonce}">body{margin:0;background:#0a0a0a;color:#f1eec0;font:700 20px system-ui;display:grid;place-items:center;height:100vh}a{color:inherit}</style><a href="/?conta=${how}">Kata</a><script nonce="${nonce}">new BroadcastChannel('kata-conta').postMessage('${how}');window.close();setTimeout(()=>location.replace('/?conta=${how}'),400)</script>`, { headers: h });
};
const viasOf = async (db, id) => (await db.prepare('SELECT via FROM acesso WHERE conta = ?').bind(id).all()).results.map((r) => r.via);

const GET = {
  async ''({ request, env }) {
    const me = await whoIs(env.CONTAS, request);
    return json({ conta: me && { id: me.id, nome: me.nome, vias: await viasOf(env.CONTAS, me.id) }, redes: ready(env) }, 200, me ? await renew(env.CONTAS, request) : {});
  },
  async ir({ request, env }, via) {
    if (!Object.hasOwn(NETS, via) || !ready(env).includes(via)) throw new Stop(404, 'rede');
    const p = { via, state: random(), nonce: random(), verifier: random(48), back: `${new URL(request.url).origin}/api/conta/volta/${via}` };
    p.proof = await proofOf(p.verifier);
    p.de = (await whoIs(env.CONTAS, request))?.id || ''; // já entrou: soma a rede à conta
    await putChallenge(env.CONTAS, 'rede:' + p.state, p);
    return go(NETS[via].go(env, p), cookie('ida', p.state, 600));
  },
  async volta({ request, env }, via) {
    const url = new URL(request.url);
    const off = cookie('ida', '', 0);
    try {
      const state = url.searchParams.get('state') || '';
      // o pedido tem que ter saído deste mesmo navegador
      if (!state || state !== readCookie(request, 'ida')) throw new Stop(400, 'rede');
      const p = await takeChallenge(env.CONTAS, 'rede:' + state);
      if (p.via !== via) throw new Stop(400, 'rede');
      const code = url.searchParams.get('code');
      if (!code) return done('desistiu', off);
      const { sub, name } = await NETS[via].who(env, code, p);
      const db = env.CONTAS;
      const me = await whoIs(db, request);
      const had = await db.prepare('SELECT conta FROM acesso WHERE via = ? AND sub = ?').bind(via, sub).first();
      if (p.de) {
        if (me?.id !== p.de) throw new Stop(400, 'rede');
        if (had && had.conta !== me.id) return done('outra', off);
        if (!had) await link(db, me.id, via, sub).run();
        return done('somou', off);
      }
      let id = had?.conta;
      if (!id) {
        const a = await newAccount(db, name);
        await db.batch([a.make, link(db, a.id, via, sub)]);
        id = a.id;
      }
      return done(had ? 'entrou' : 'criou', off, await openSession(db, id));
    } catch (err) {
      if (!(err instanceof Stop)) console.error('volta', err.stack || err.message);
      return done('falhou', off);
    }
  },
};
const link = (db, conta, via, sub, key = null, alg = null, count = 0) => db.prepare('INSERT INTO acesso (via, sub, conta, chave, alg, contador, criado) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(via, sub, conta, key, alg, count, now());

const POST = {
  // o começo dos dois caminhos da chave de acesso
  async desafio({ request, env }) {
    const id = random();
    await putChallenge(env.CONTAS, 'chave:' + id, {});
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
    await putChallenge(env.CONTAS, 'codigo:' + b64u(await sha256(code)), { conta: me.id });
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
    await db.batch(['peca', 'foto', 'acesso', 'sessao'].map((t) => db.prepare(`DELETE FROM ${t} WHERE conta = ?`).bind(me.id)).concat(db.prepare('DELETE FROM conta WHERE id = ?').bind(me.id)));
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
