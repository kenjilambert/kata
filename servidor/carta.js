// Entrar com um código que chega por email (Resend, segredo RESEND_CHAVE).
// O email não vai pro banco: fica só um número feito dele.
import { Stop, now, DAY, b64u, sha256, random } from './base.js';

const LIFE = 600; // o código vale dez minutos
const TRIES = 5;
const WAIT = 45; // segundos entre um código e outro pro mesmo email
const LIMIT = { sub: 6, ip: 15, all: 95 }; // por dia; o plano grátis manda 100

// só o que tem cara de chave: colar no terminal às vezes traz sobra junto
const keyOf = (env) => String(env.RESEND_CHAVE || '').match(/re_\w{16,}/)?.[0] || '';
export const mailOn = (env) => !!keyOf(env);
export function cleanMail(v) {
  const m = String(v ?? '').trim().toLowerCase();
  if (m.length > 160 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(m)) throw new Stop(400, 'email');
  return m;
}
const mark = async (...parts) => b64u(await sha256(parts.join('\n')));
const sixDigits = () => {
  for (;;) {
    const [n] = crypto.getRandomValues(new Uint32Array(1));
    if (n < 4294000000) return String(n % 1000000).padStart(6, '0');
  }
};
export const sweep = (db) => db.prepare('DELETE FROM carta WHERE quando <= ?').bind(now() - DAY).run();

const T = {
  pt: { subject: (c) => `${c} é o seu código do Kata`, say: 'Seu código pra entrar no Kata', how: 'Digite na janela que você deixou aberta. Vale por 10 minutos.', not: 'Não foi você? Pode ignorar este email.' },
  ja: { subject: (c) => `${c}：Kataのログインコード`, say: 'Kataのログインコード', how: '開いたままの画面に入力してください。有効時間は10分です。', not: '心当たりがない場合は、このメールを無視してください。' },
  en: { subject: (c) => `${c} is your Kata code`, say: 'Your code to sign in to Kata', how: 'Type it in the window you left open. It works for 10 minutes.', not: 'Wasn’t you? You can ignore this email.' },
};
const cell = (c) => `<td width="25%" height="28" bgcolor="${c}" style="background:${c};height:28px;font-size:0;line-height:0">&nbsp;</td>`;
export function letter(code, lang) {
  const t = T[lang] || T.pt;
  const font = "font-family:'Space Grotesk',Helvetica,Arial,sans-serif;color:#0a0a0a";
  const html = `<!doctype html><html lang="${lang === 'en' || lang === 'ja' ? lang : 'pt-BR'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kata</title></head><body style="margin:0;padding:0;background:#0a0a0a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0a0a0a"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px"><tr>${['#ea4530', '#f1eec0', '#3aa1d8', '#ea4530'].map(cell).join('')}</tr><tr><td colspan="4" bgcolor="#f1eec0" style="background:#f1eec0;padding:32px 24px;${font}"><p style="margin:0 0 20px;font-size:20px;line-height:1.25;font-weight:700">${t.say}</p><p style="margin:0 0 20px;font-size:56px;line-height:1;font-weight:700;letter-spacing:4px">${code}</p><p style="margin:0;font-size:16px;line-height:1.4">${t.how}</p></td></tr><tr><td colspan="4" bgcolor="#3aa1d8" style="background:#3aa1d8;padding:16px 24px;font-size:14px;line-height:1.4;${font}">${t.not}</td></tr></table></td></tr></table></body></html>`;
  return { subject: t.subject(code), html, text: `${t.say}: ${code}\n\n${t.how}\n${t.not}\n` };
}

/** Manda o código e devolve o número do pedido, que fica num cookie. */
export async function sendLetter(env, { mail, lang, from, ip }) {
  const db = env.CONTAS;
  const t = now();
  const sub = await mark('email', mail);
  // embaralhado com o segredo: sem ele não dá pra voltar ao endereço
  const spot = await mark(keyOf(env), ip || '');
  await sweep(db);
  const n = await db.prepare('SELECT count(*) todos, coalesce(sum(sub = ?), 0) meus, coalesce(sum(ip = ?), 0) daqui, max(CASE WHEN sub = ? THEN quando END) ultimo FROM carta').bind(sub, spot, sub).first();
  if (n.ultimo && t - n.ultimo < WAIT) throw new Stop(429, 'espera');
  if (n.todos >= LIMIT.all || n.meus >= LIMIT.sub || n.daqui >= LIMIT.ip) throw new Stop(429, 'cartas');
  const id = random();
  const code = sixDigits();
  await db.prepare('INSERT INTO carta (id, sub, ip, codigo, conta, tentativas, usada, quando) VALUES (?, ?, ?, ?, ?, 0, 0, ?)').bind(await mark(id), sub, spot, await mark(id, code), from, t).run();
  const r = await fetch(env.RESEND_URL || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${keyOf(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Kata <kata@kenjilambert.com>', to: [mail], ...letter(code, lang) }),
  }).catch(() => null);
  if (!r?.ok) {
    const why = r ? await r.json().catch(() => ({})) : {};
    console.error('carta', r?.status, why.name, why.message);
    await db.prepare('UPDATE carta SET usada = 1 WHERE id = ?').bind(await mark(id)).run();
    // 500 e não 502: a Cloudflare troca o 502 pela página dela e o motivo se perde
    throw new Stop(r?.status === 429 ? 429 : 500, r?.status === 429 ? 'cartas' : 'envio');
  }
  return id;
}

/** Confere o código: cinco tentativas, uma entrada só. */
export async function openLetter(db, id, code) {
  const bad = new Stop(400, 'codigo');
  code = String(code ?? '').replace(/\D/g, '');
  if (!/^[\w-]{43}$/.test(id) || code.length !== 6) throw bad;
  const key = await mark(id);
  const row = await db.prepare('UPDATE carta SET tentativas = tentativas + 1 WHERE id = ? AND usada = 0 AND tentativas < ? AND quando > ? RETURNING sub, codigo, conta').bind(key, TRIES, now() - LIFE).first();
  if (!row || row.codigo !== (await mark(id, code))) throw bad;
  if (!(await db.prepare('UPDATE carta SET usada = 1 WHERE id = ? AND usada = 0 RETURNING id').bind(key).first())) throw bad;
  return { sub: row.sub, from: row.conta };
}
