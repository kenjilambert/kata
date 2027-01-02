# Kata

Gerador procedural de padrões, texturas, gráficos, letras e formas em 3D, com um editor de fotos e vídeos. É de graça e roda no navegador: https://kata.kenjilambert.com

Feito por Kenji Lambert.

## Rodar no computador

```
py -m http.server 5543
```

Abra `http://localhost:5543`. Se aparecer uma versão antiga, troque a porta: o navegador guarda os arquivos por endereço.

O site é estático, em JavaScript puro, sem etapa de montagem. O Node só entra nos testes e nas páginas de apresentação.

## Antes de publicar

1. `node tools/make-about.mjs`, se mudou a apresentação ou as páginas de busca.
2. `py tools/build-assets.py`, sempre que mudar algo em `src/`. Cada arquivo sai com um código no endereço (`?v=`), e é isso que faz o navegador buscar a versão nova. Se esquecer, quem já entrou no site continua vendo a antiga. Não mexa à mão no que fica entre os marcadores `assets:*`.
3. `npm test`.

Mandar pra `main` publica sozinho no Cloudflare Pages, pelo `.github/workflows/deploy.yml`.

## Onde fica cada coisa

- `src/core/`: o que todas as abas usam, como cores, temas, formas, exportação e textos.
- `src/ui/`: menus, botões, tutorial, conta e telas de aviso.
- `src/modules/`: uma pasta por aba. `grid-icons` é o Azulejo, `mosaic` o Mosaico, `texture` a Textura, `object-3d` o Objeto, `gradient-tiles` o Gradiente, `illusion` o Labirinto, `type` as Fontes, `sound-tiles` o Som, `video-tiles` o Espelho, `studio` o Studio e `gallery` a Galeria.
- `functions/`: conta e galeria na nuvem.
- `tools/`: scripts que montam páginas, ícones e a lista de arquivos.
- `tests/`: testes, rodados com `npm test`.

## Somar uma aba

Crie a pasta em `src/modules/` com `{ id, label, mount(container), unmount() }`, ponha a aba na lista `MODULES` de `src/main.js` e rode o `build-assets.py`.

## Textos

Tudo em português e inglês, do jeito que se fala: frase curta, palavra comum, sem travessão, sem seta e sem frase de efeito. O teste `tests/textos.test.mjs` confere.
