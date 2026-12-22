# Kata

Estúdio de geração procedural de padrões e imagens, em abas independentes que compartilham um núcleo (`src/core/`). HTML/CSS/JS puro com ES modules, sem bundler e sem backend. O público é designer e ilustrador, então a interface evita jargão técnico e colar (Ctrl+V) é o jeito principal de trazer imagem.

Nada pago no site: sem API de IA, sem backend com custo, sem serviço cobrado. Quando algo precisar ficar "mais inteligente", o caminho é algoritmo melhor (ver `src/core/composition.js`).

## Comandos

- Rodar: `py -m http.server 5543` e abrir `http://localhost:5543`. Se vier versão velha do cache, `?nocache=<n>` na URL.
- Testar: `npm test`. Um arquivo só: `node --test tests/rubik.test.mjs`. No PC do Kenji o Node fica em `C:\Program Files\nodejs`, fora do PATH do Git Bash.
- Antes de commitar: `py tools/build-assets.py`. Ele atualiza as versões dos arquivos no `index.html`, `_headers`, `sw.js` e `src/generated/`. Sem isso o commit fica com hash velho. O que está entre marcadores `assets:*` é gerado por ele.
- Fora do Windows, `python3` no lugar de `py`.

## Quanto checar

- Rode os testes do que mudou, uma vez, e o `npm test` inteiro uma vez no fim.
- Mudança visual: siga `.claude/skills/verify/SKILL.md` e olhe o resultado na tela. Os testes cobrem gerador, temas, cor e i18n, não a aparência.
- Texto, cor ou espaçamento: uma olhada basta, sem benchmark nem comparação antes/depois.
- Bug difícil de reproduzir, `sw.js`, `_headers`, build e deploy: cheque o quanto precisar, porque um erro ali fica em cache no navegador das pessoas.
- Faça o que foi pedido. Se notar outra coisa que vale mexer, liste no fim.

## Publicação

Trate a `main` como produção: trabalhe em branch, mostre um print da tela pro Kenji e só leve pra `main` quando ele disser "publica". Vale até pra ajuste pequeno.

Quando ele disser "publica", faça tudo sem pedir passo manual: leve pra `main`, dê push e, no PC do Kenji, rode `publicar.cmd /auto` com a `main` atualizada e sem mudança local. Ele usa o login do wrangler que já existe lá. Confira em kata.kenjilambert.com se a versão nova entrou. O GitHub Actions roda build e testes a cada push, mas só publica se existir o segredo `CLOUDFLARE_API_TOKEN` no repositório.

## O que o código não deixa óbvio

- Imports dentro de Web Worker não passam pelo importmap, então chegam sem hash. O build gera regras `must-revalidate` pra eles em `_headers`.
- Os workers devolvem um ImageBitmap por quadro em vez de usar `transferControlToOffscreen`, que quebrava `captureStream` e `toBlob`. Pra depurar na thread principal: `localStorage.KATA_FORCE_MAIN_THREAD = '1'`.
- O CSP em `_headers` é fechado em `'self'`: biblioteca nova entra vendorizada em `src/vendor/`, não por CDN.
- `src/modules/object-3d/rubik.js` é o modelo puro do cubo mágico (inteiros, testado); `engine.js` só desenha.
- No Objeto, lados que dividem cor se diferenciam pelo ícone ou acabamento, nunca por cor fora do tema.
- Jeitos de grão da Textura (`texture/grain.js`): medida sempre em casas e tempo só como ângulo. Regras, pesquisa e ideias pendentes de dither em `DITHER.md`.
- Texto de interface entra em `pt` e `en` em `src/core/i18n.js`: o site é mostrado pra gente que só fala inglês.

## Módulo novo

Pasta em `src/modules/` expondo `{ id, label, mount(container), unmount() }`, um cartão com `load: () => import(...)` em `MODULES` no `src/main.js`, e rodar o build. Reaproveite `src/core/` antes de criar utilitário novo.

## Gosto do Kenji

- Gosta de poder de escolha: na dúvida, some formas e parâmetros em vez de consolidar.
- Pôster gráfico de bloco e pixel, cor forte. Nada de flat genérico.
- Os tokens de cor, raio e fonte ficam no `:root` de `src/style.css`. Dark-only.
- Controles: poucas opções curtas = segmented; número exato = stepper; contínuo = slider com unidade que signifique algo; liga/desliga = switch, e o que depende dele só aparece ligado.
- Referência de outro artista mostra o que é possível. A estética sai do próprio Kata.
