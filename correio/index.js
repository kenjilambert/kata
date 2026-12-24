// Manda por email o que chega no formulário de contato. Não tem endereço
// público: só a função /api/contato do site chama (ligação CORREIO).
import { EmailMessage } from 'cloudflare:email';

const FROM = 'kata@kenjilambert.com';
const TO = 'kenjilambert@gmail.com';
const b64 = (s) => btoa(Array.from(new TextEncoder().encode(s), (c) => String.fromCharCode(c)).join(''));

export default {
  async fetch(request, env) {
    const { name, mail, msg } = await request.json();
    // quem escreve não entra em cabeçalho nenhum, a não ser o Reply-To já conferido
    const reply = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(mail) ? `Reply-To: ${mail}\r\n` : '';
    const body = `${msg}\n\nDe: ${name || 'sem nome'}\nEmail: ${mail || 'não deixou'}\n`;
    const raw =
      `From: Kata <${FROM}>\r\nTo: ${TO}\r\n${reply}Subject: =?UTF-8?B?${b64('Kata: mensagem do site')}?=\r\n` +
      `Message-ID: <${crypto.randomUUID()}@kenjilambert.com>\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\n` +
      `Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(body).replace(/.{76}/g, '$&\r\n')}\r\n`;
    await env.EMAIL.send(new EmailMessage(FROM, TO, raw));
    return new Response(null, { status: 204 });
  },
};
