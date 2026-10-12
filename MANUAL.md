# MANUAL do Kata — pra mexer sozinho, sem ajuda de ninguém

Este arquivo existe pra você conseguir rodar, editar, publicar e recuperar o
Kata sem depender do Claude nem de nenhuma conta de empresa. Tudo que o site
precisa está nesta pasta. Nada aqui é pago.

## O que é de quem

| Coisa | Conta | Observação |
|---|---|---|
| Código | GitHub `kenjilambert/kata` | conta pessoal |
| Hospedagem | Cloudflare Pages, projeto `kata` | conta `Kenjilambert@gmail.com`, plano grátis |
| Domínio | `kata.kenjilambert.com` | apontado pro Cloudflare Pages |
| Backup | `K:\Documentos\BACKUPS\kata\` e iCloud Drive | zip + bundle do git, ver no fim |

Nenhuma parte depende da Team Liquid nem do Claude. Sem Claude você perde só
o "ajudante"; o site, o código e a publicação continuam iguais.

## Rodar no seu computador (sem internet)

Dois cliques em **`rodar.cmd`**. Ele abre o navegador em
`http://localhost:5543`. Pra parar, feche a janela preta.

Só precisa do Python instalado (já está). Não precisa de Node, npm, nem
internet. Não dá pra abrir o `index.html` direto com dois cliques porque o
navegador bloqueia módulos JS por `file://` — por isso o servidor.

Se o navegador mostrar uma versão antiga depois de você editar algo, abra
`http://localhost:5543/?nocache=1` (troque o número a cada vez).

## Editar

- Cores, fontes, espaçamentos: `src/style.css` (as variáveis de cor ficam no
  topo, em `:root`).
- Textos em português/inglês: `src/core/i18n.js` (duas listas, `pt` e `en`,
  mesma chave nas duas).
- Temas do Azulejo: `src/modules/grid-icons/themes.json`.
- Paletas de cor: `src/core/palette.js`.
- Cada aba é uma pasta em `src/modules/`.

Depois de editar, teste com `rodar.cmd`. Se quebrou e você não sabe o que
foi, desfaz com o git (ver "Se deu errado").

## Publicar

**Jeito normal:** salvar no git e enviar pro GitHub. O GitHub publica sozinho
no Cloudflare em 1 a 2 minutos (arquivo `.github/workflows/deploy.yml`).

```
cd K:\Documentos\GitHub\kata
git add -A
git commit -m "o que você mudou"
git push
```

Dá pra ver se publicou em `https://github.com/kenjilambert/kata/actions`
(bolinha verde = publicou; vermelha = clique pra ler o erro; o site antigo
continua no ar enquanto isso).

Pra isso funcionar, o repositório precisa do segredo `CLOUDFLARE_API_TOKEN`
(Settings → Secrets and variables → Actions). Se um dia ele expirar ou
sumir: no Cloudflare, "My Profile → API Tokens → Create Token → Custom",
permissão "Cloudflare Pages: Edit" na sua conta; cole o token no GitHub com
esse mesmo nome.

**Plano B (sem o GitHub Actions):** dois cliques em **`publicar.cmd`**.
Precisa de internet e de Node (já está em `C:\Program Files\nodejs`). Na
primeira vez pode pedir login do Cloudflare: abre o navegador, você entra
com a conta `Kenjilambert@gmail.com` e volta. O script só publica se os
testes passarem.

**Importante:** antes de publicar, sempre rodar `py tools\build-assets.py`
(o `publicar.cmd` e o GitHub Actions já fazem isso sozinhos). Ele atualiza os
códigos de versão dos arquivos; sem isso o navegador das pessoas pode ficar
com a versão velha em cache por muito tempo.

## Se deu errado

- **Voltar o site no ar pra versão anterior, na hora:** Cloudflare →
  Workers & Pages → `kata` → aba Deployments → nos três pontinhos do deploy
  anterior → "Rollback to this deployment". Não precisa de código.
- **Desfazer uma edição local que você ainda não salvou:** `git checkout -- .`
  (apaga tudo que mudou desde o último commit).
- **Voltar pra um commit anterior:** `git log --oneline` mostra a lista;
  `git revert <código>` cria um commit que desfaz aquele.
- **Testes:** `npm test` na pasta. Eles checam que o gerador continua
  determinístico, que simetrias funcionam, que o SVG sai válido, que PT e EN
  têm as mesmas chaves. Se falhar, a mensagem diz qual.

## Restaurar do backup

Em `K:\Documentos\BACKUPS\kata\` (e no iCloud Drive) tem dois arquivos por
data:

- `kata-AAAA-MM-DD.zip` — a pasta inteira como está, inclusive o `.git`.
  Descompacte em qualquer lugar e use `rodar.cmd`. Pronto.
- `kata-AAAA-MM-DD.bundle` — o histórico git completo num arquivo só.
  Pra recriar a pasta a partir dele:

```
git clone K:\Documentos\BACKUPS\kata\kata-AAAA-MM-DD.bundle kata
```

Se o GitHub sumir, esse clone vira o novo original: crie um repositório vazio
lá, `git remote set-url origin <url nova>` e `git push -u origin main`.

Pra fazer um backup novo (a qualquer momento):

```
cd K:\Documentos\GitHub\kata
git bundle create K:\Documentos\BACKUPS\kata\kata-%date:~6,4%-%date:~3,2%-%date:~0,2%.bundle --all
```

## O que roda onde (pra não ter susto)

- O site é 100% estático: HTML, CSS e JS puro, sem bundler. Qualquer
  hospedagem estática serve (Cloudflare, Netlify, GitHub Pages, Vercel).
- Fontes estão em `fonts/` (não vêm do Google).
- `sw.js` deixa o site funcionar offline depois da primeira visita e só é
  registrado no domínio de verdade, nunca no `localhost`.
- `tools/build-assets.py` gera o `importmap` e os hashes no `index.html` e
  no `_headers`. Não edite à mão o que está entre os marcadores `assets:*`.
- `tests/` e `tools/` não vão pro site publicado.

## Se um dia voltar a usar o Claude

Mostre a ele este arquivo e o `CLAUDE.md` (que tem o detalhe técnico). A
regra que vale continua: nada pago no site.
