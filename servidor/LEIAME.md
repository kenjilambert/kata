# Contas do Kata

- `functions/api/conta` e `functions/api/galeria`: as rotas. A lógica fica aqui em `servidor/`.
- Banco: `kata-contas` (Cloudflare D1). Tabelas em `contas.sql`.
- Funciona sem nenhum segredo: digital, rosto, PIN e código curto.
- Código por email: `carta.js`, pelo Resend. Só aparece com o segredo `RESEND_CHAVE` (permissão Sending access,
  domínio kenjilambert.com). Grátis até 100 emails por dia; o Kata para em 95.
- Cada rede só aparece no site quando os segredos dela existem. Nunca pôr segredo no repositório.

## Ligar uma rede

Os segredos entram no painel da Cloudflare: Workers & Pages, kata, Settings, Variables and Secrets,
Production, tipo Secret. Depois é só publicar de novo.

| Rede | Segredos | Endereço de retorno pra cadastrar |
|---|---|---|
| Google | só `GOOGLE_ID`, que é público e fica em `wrangler.toml` | `https://kata.kenjilambert.com/api/conta/volta/google` |
| Facebook | `FACEBOOK_ID`, `FACEBOOK_SEGREDO` | `https://kata.kenjilambert.com/api/conta/volta/facebook` |
| Apple | `APPLE_ID` (Services ID), `APPLE_TIME` (Team ID), `APPLE_CHAVE_ID` (Key ID), `APPLE_CHAVE` (o texto do arquivo .p8) | `https://kata.kenjilambert.com/api/conta/volta/apple` |

- Google: console.cloud.google.com, Google Auth Platform, Clients, Web application.
- Facebook: developers.facebook.com, Facebook Login. Pede a página de privacidade
  (`/privacidade/`) e a de apagar dados (`/privacidade/#apagar`).
- Apple: precisa do Apple Developer Program, que é pago.
