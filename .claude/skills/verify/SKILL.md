---
name: verify
description: Confere uma mudança do Kata no navegador, como um usuário faria. Use depois de mexer em interface, desenho, exportação ou carregamento.
---

# Conferir o Kata na tela

1. Na raiz do repo: `py tools/build-assets.py` e depois `py -m http.server 5543` em segundo plano (`python3` fora do Windows).
2. Abra `http://localhost:5543/?nocache=<número novo>` no navegador disponível.
3. Vá na aba que mudou e use o controle que mudou, do jeito que um designer usaria. Se mexeu em `src/core/` ou `src/ui/`, passe também por Azulejo, Mosaico e Objeto, que dependem deles.
4. Olhe o preview num print em tamanho real, em desktop e em 390px de largura.
5. Confira o console: sem erro e sem toast de erro.
6. Se mexeu em exportação, exporte um arquivo e abra.
7. Pare só o servidor que você iniciou.

Som e Espelho precisam de microfone, câmera ou arquivo. Se não der pra testar, diga isso no resumo em vez de dar como conferido.

No fim, conte o que você viu funcionando e o que não deu pra checar.
