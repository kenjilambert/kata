// Mensagem do formulário de contato (sobre/contato.js). Guarda só o que a
// pessoa escreveu. Ler com: node tools/uso.mjs mensagens
import { brake, Stop } from '../../servidor/base.js';

const no = (status) => new Response(null, { status });
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, n);

export async function onRequestPost({ request, env, waitUntil }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return no(403);
  const raw = await request.text();
  if (raw.length > 20000) return no(413);
  let d;
  try {
    d = JSON.parse(raw);
  } catch {
    return no(400);
  }
  if (d?.site) return no(204); // campo escondido: só robô preenche
  const [name, mail, msg] = [text(d?.name, 80), text(d?.mail, 160), text(d?.msg, 4000)];
  if (!msg || (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))) return no(400);
  try {
    // seis por hora de um mesmo lugar: um robô sozinho não cala o formulário
    await brake(env.CONTAS, 'contato', request, 6, 3600);
    const hour = new Date(Date.now() - 36e5).toISOString().slice(0, 19);
    const { n } = await env.USO.prepare('SELECT count(*) n FROM mensagens WHERE quando > ?').bind(hour).first();
    if (n >= 100) return no(429); // enxurrada: o site manda pro email
    await env.USO.prepare('INSERT INTO mensagens (quando, nome, email, mensagem, lingua) VALUES (?, ?, ?, ?, ?)').bind(new Date().toISOString().slice(0, 19), name, mail, msg, text(d.lang, 5)).run();
  } catch (err) {
    if (err instanceof Stop) return no(err.status);
    console.error('contato', err.message);
    return no(500);
  }
  // já está guardada: se o email falhar, ela não se perde
  waitUntil(
    env.CORREIO.fetch('https://correio/', { method: 'POST', body: JSON.stringify({ name, mail, msg }) })
      .then((r) => r.ok || console.error('correio', r.status))
      .catch((err) => console.error('correio', err.message))
  );
  return no(204);
}
