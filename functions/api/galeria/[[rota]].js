// A galeria de quem entrou: peças e fotos, sempre só da própria conta.
import { answer, sameSite, json, Stop, mustBe, now } from '../../../servidor/base.js';

const LIMIT = 60e6; // por pessoa
const ALL = 420e6; // o banco grátis tem 500 MB: para antes de encher
const PIECE = 1.9e6; // o banco aceita até 2 MB por linha
const PIECES = 2000;
const UID = /^[a-z0-9-]{2,20}\.\d{12,14}$/;
const PHOTO = /^[0-9a-f]{20}$/;
const TYPE = /^image\/(png|jpeg|webp|gif|avif)$/;

const used = async (db, id) => {
  const [a, b] = await db.batch(['peca', 'foto'].map((t) => db.prepare(`SELECT coalesce(sum(tamanho), 0) n FROM ${t} WHERE conta = ?`).bind(id)));
  return a.results[0].n + b.results[0].n;
};
async function room(db, id, size) {
  if ((await used(db, id)) + size > LIMIT) throw new Stop(507, 'cheia');
  const { meta } = await db.prepare('SELECT 1').run();
  if ((meta.size_after || 0) + size > ALL) throw new Stop(507, 'lotado');
}

async function handle({ request, env, params }) {
  const db = env.CONTAS;
  const how = request.method;
  if (how !== 'GET') sameSite(request);
  const me = await mustBe(db, request);
  const [kind = '', key = ''] = params.rota || [];

  if (!kind && how === 'GET') {
    const [p, f] = await db.batch([db.prepare('SELECT uid, apagada FROM peca WHERE conta = ?').bind(me.id), db.prepare('SELECT id FROM foto WHERE conta = ?').bind(me.id)]);
    return json({ conta: me.id, pecas: p.results.filter((r) => !r.apagada).map((r) => r.uid), apagadas: p.results.filter((r) => r.apagada).map((r) => r.uid), fotos: f.results.map((r) => r.id), usado: await used(db, me.id), limite: LIMIT });
  }
  if (kind === 'peca' && UID.test(key)) {
    if (how === 'GET') {
      const row = await db.prepare('SELECT dados FROM peca WHERE conta = ? AND uid = ? AND apagada = 0').bind(me.id, key).first();
      if (!row) throw new Stop(404, 'peca');
      return new Response(row.dados, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
    if (how === 'DELETE') {
      await db.prepare("INSERT INTO peca (conta, uid, dados, tamanho, apagada, mudou) VALUES (?1, ?2, '', 0, 1, ?3) ON CONFLICT (conta, uid) DO UPDATE SET dados = '', fotos = '', tamanho = 0, apagada = 1, mudou = ?3").bind(me.id, key, now()).run();
      // foto que nenhuma peça usa mais sai junto
      await db.prepare("DELETE FROM foto WHERE conta = ?1 AND NOT EXISTS (SELECT 1 FROM peca WHERE conta = ?1 AND instr(peca.fotos, foto.id) > 0)").bind(me.id).run();
      return json({ ok: true });
    }
    if (how === 'PUT') {
      const raw = await request.text();
      const size = new TextEncoder().encode(raw).length;
      if (size > PIECE) throw new Stop(413, 'grande');
      let d;
      try {
        d = JSON.parse(raw);
      } catch {}
      if (!d || typeof d.snap !== 'object' || `${d.tab}.${d.createdAt}` !== key) throw new Stop(400, 'corpo');
      // as apagadas não contam, e mandar de novo (trocar o nome) só soma a diferença
      const { n, tem, era } = await db.prepare('SELECT coalesce(sum(apagada = 0), 0) n, coalesce(sum(uid = ?2), 0) tem, coalesce(sum(CASE WHEN uid = ?2 THEN tamanho END), 0) era FROM peca WHERE conta = ?1').bind(me.id, key).first();
      if (!tem && n >= PIECES) throw new Stop(507, 'cheia');
      if (size > era) await room(db, me.id, size - era);
      // mandar de novo é trocar o nome; apagada em outro aparelho não volta
      await db.prepare('INSERT INTO peca (conta, uid, dados, tamanho, mudou, fotos) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (conta, uid) DO UPDATE SET dados = excluded.dados, tamanho = excluded.tamanho, mudou = excluded.mudou, fotos = excluded.fotos WHERE peca.apagada = 0').bind(me.id, key, raw, size, now(), [...new Set([...raw.matchAll(/"photo:([0-9a-f]{20})"/g)].map((m) => m[1]))].join(' ')).run();
      return json({ ok: true });
    }
  }
  if (kind === 'foto' && PHOTO.test(key)) {
    if (how === 'GET') {
      const row = await db.prepare('SELECT tipo, dados FROM foto WHERE conta = ? AND id = ?').bind(me.id, key).first();
      if (!row) throw new Stop(404, 'foto');
      return new Response(new Uint8Array(row.dados), { headers: { 'Content-Type': row.tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
    }
    if (how === 'PUT') {
      const type = request.headers.get('Content-Type') || '';
      if (!TYPE.test(type)) throw new Stop(415, 'foto');
      if (+request.headers.get('Content-Length') > PIECE) throw new Stop(413, 'grande');
      const buf = await request.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > PIECE) throw new Stop(413, 'grande');
      await room(db, me.id, buf.byteLength);
      await db.prepare('INSERT INTO foto (conta, id, tipo, dados, tamanho) VALUES (?, ?, ?, ?, ?) ON CONFLICT (conta, id) DO NOTHING').bind(me.id, key, type, buf, buf.byteLength).run();
      return json({ ok: true });
    }
  }
  throw new Stop(404, 'rota');
}
export const onRequest = (ctx) => answer(() => handle(ctx));
