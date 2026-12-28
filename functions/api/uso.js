// Recebe o resumo anônimo de uso (src/core/usage.js). Guarda país e o que foi
// usado. Não guarda IP, navegador completo nem nada que diga quem é a pessoa.
import { brake } from '../../servidor/base.js';

const KINDS = new Set(['aba', 'efeito', 'sorte', 'baixou', 'guardou', 'foto', 'erro', 'guia', 'tempo', 'sugestao', 'link']);
const word = (v, n) => String(v ?? '').replace(/[^\p{L}\p{N} .,:_'()-]/gu, '').slice(0, n);
const no = (status) => new Response(null, { status });

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return no(403);
  const raw = await request.text();
  if (raw.length > 8000) return no(413);
  let d;
  try {
    d = JSON.parse(raw);
  } catch {
    return no(400);
  }
  if (!d || !/^[a-z0-9]{8,20}$/.test(d.s) || !Array.isArray(d.e)) return no(400);
  const events = d.e.slice(0, 120).filter((e) => Array.isArray(e) && KINDS.has(e[0])).map(([k, v, at]) => [k, word(v, 100), Math.max(0, Math.min(86400, Math.round(+at) || 0))]);
  try {
    // teto do dia pro site todo (sem olhar de quem é): o banco nunca enche
    await brake(env.CONTAS, 'uso', null, 30000, 86400);
    await env.USO.prepare('INSERT INTO uso (quando, visita, pais, aparelho, lingua, origem, via, eventos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(new Date().toISOString().slice(0, 19), d.s, word(request.cf?.country, 2), word(d.d, 12), word(d.l, 5), word(d.r, 60), word(d.v, 24), JSON.stringify(events))
      .run();
  } catch (err) {
    console.error('uso', err.message); // medir nunca pode atrapalhar o site
  }
  return no(204);
}
