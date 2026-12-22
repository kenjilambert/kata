# Dither e distorção no Kata

Tudo que saiu da pesquisa de 22/12/2026 e do protótipo da Suki: o que já virou código, o que foi aprendido e o que falta fazer. Pra continuar sem precisar da conversa.

- Código: `src/modules/texture/grain.js` (os cinco jeitos) e a ligação em `engine.js` / `index.js` da Textura.
- Protótipo de onde saiu: `explorations/suki-dither-engine.html`. Abre sozinho no navegador e tem uma câmera 3D em shader. As ideias abaixo apontam pra ele quando o trecho já existe lá.

## Comece por aqui

Situação em 22/12/2026: os cinco jeitos estão na branch `textura-dithers`, fora da `main` e fora do site. Testes, volta do movimento e PNG conferidos.

Falta conferir antes de publicar:

1. Gravar um vídeo com cada jeito e abrir o arquivo.
2. Câmera ao vivo.
3. Velocidade num celular de verdade, com o Pelo primeiro, que é o mais pesado.

Depois disso, seguir as ideias pendentes na ordem em que estão. As três primeiras a fazer: 1 (Poro no Objeto), 2 (Arrasto que segue o movimento) e 4 (jeitos no pincel). Uma por vez, com print pro Kenji entre elas.

## A direção

O efeito constrói a forma. Textura colada por cima da imagem não entra.

- Fora: VHS, scanline de enfeite, RGB split, neon, papel amassado, grunge.
- Teste rápido: se tirar o efeito e a composição continuar igual, ele era só filtro.
- O ponto muda de tamanho, lugar ou direção **por causa** da imagem.
- Áreas chapadas são parte do desenho. Dither no quadro inteiro vira lama.

O que os pôsteres da Suki ensinaram:

1. Crop extremo ganha do objeto inteiro.
2. Corta e distorce antes, pontilha depois. O corte parece parte da imagem.
3. Mistura de escalas de ponto no mesmo quadro: fino, grosso e chapado.
4. Traço técnico limpo por cima funciona. Traço "carcomido" parece xerox.
5. Poucas cores mandando: `#39a1d8`, `#ea4531`, `#f1efbf`, `#0a0a0a`, `#e6ff2f`.
6. Tipo sempre em cima de base chapada. Logo translúcido em textura some.

## O que já está feito

| Jeito | Como decide o ponto | "Força" controla |
|---|---|---|
| Poeira | Divide o bloco enquanto o tom muda dentro dele; ruído azul decide a cor | quanto detalhe |
| Pelo | Média do ruído azul andando pelo contorno (LIC, line integral convolution) | comprimento do fio |
| Fatia | Cortes recursivos; cada um com zoom, tamanho de ponto e meia volta de tempo próprios | número de cortes |
| Arrasto | Faixas num eixo só; depois de um ponto a imagem estica até quase parar | quanto puxa |
| Poro | Grade deslocada pelo relevo do tom, que dobra ou parte pra manter o espaço | relevo |

Todos obedecem tema, Duas cores, Da imagem, Poucos tons, pincel, texto, Revelar e exportação de PNG e vídeo. SVG não sai (ver ideia 9).

### Regras pra não quebrar

- Medida sempre em casas (`uCell`), nunca em pixel. Já deu bug: um sorteio que usava o tamanho em pixel fazia o PNG grande sair com outro desenho.
- O tempo só entra como `sin(uTh...)` ou `cos(uTh...)`. Tem teste pra isso. Efeito com memória de quadro anterior não fecha o loop sozinho.
- Ruído azul com `NEAREST` e `texelFetch`. Interpolado, ele vira cinza.
- O contorno (`slope`) é lido da imagem borrada pelos mipmaps. Lido direto, o fio treme.
- `smoothstep(0.08, 0.92)` na mistura entre duas cores é o que deixa as áreas chapadas.
- Pelo é o mais pesado (umas 85 leituras por pixel). O PNG dele muda um pouco de fio em relação à prévia.

## Ideias que ainda não existem

Em ordem do que mais muda o resultado.

### 1. Poro no Objeto 3D
Pontos grudados na superfície: o objeto gira e eles vão junto, sem crescer quando chega perto. É a técnica *surface-stable fractal dithering*, do Rune Skovbo Johansen.
**Onde:** acabamento novo em `object-3d/engine.js`, usando o UV da peça. **Já pronto:** `ST==3` no `fs_out` do protótipo.
**Cuidado:** na borda de cada peça o UV salta. Usar a menor diferença entre os dois lados do pixel, como no protótipo.

### 2. Arrasto que segue o movimento do vídeo
Hoje as faixas são sorteadas. Com fluxo óptico (medir pra onde cada pedaço andou), quem se mexe na câmera é que borra.
**Onde:** Textura com fonte Vídeo ou Câmera, e Espelho. Lucas-Kanade em 2 ou 3 níveis cabe em WebGL2.
**Cuidado:** zerar o movimento onde a conta não explica a mudança (corte, piscada). Conferir se não pisca forte. Pra fechar o vídeo em loop, usar a mesma emenda que a Reação já usa em `recFrame`.

### 3. Fatia com os quadros passados
Na câmera e no vídeo, guardar uns 12 quadros e cada corte mostra um deles: a pessoa aparece em vários momentos.
**Já pronto:** `TEXTURE_2D_ARRAY` + `copyTexSubImage3D` no protótipo (`push()` e `HI`).

### 4. Jeitos de grão no pincel
Liberar poeira, pelo e os outros em "Outro jeito" (`mode2`). É o caminho mais direto pra misturar escalas no mesmo quadro: olho em ponto fino, fundo em bloco.
**Onde:** `uWhere == 2` no `GRAIN_FRAG`, como as tintas fazem, e a lista de opções do `mode2`.

### 5. Onda, linha e vórtice no limiar
A família Glitch do Dither Boy parece ser isto: um pontilhado comum com o limiar somado a uma onda. Aqui seria um controle "Modular" (Nada, Onda, Linhas, Vórtice, Contorno) valendo pra todos os jeitos.
**Onde:** somar no `th` antes do `ink()`. **Cuidado:** onda horizontal fina demais vira scanline.

### 6. Poro com as formas do Kata
Trocar a bolinha pela forma escolhida em Formas, lendo o atlas. É o que deixa o Poro com cara de Kata.
**Onde:** o `step(length(...))` do `pore()` vira uma leitura do atlas, como `shapeMask` em `ink.js`.

### 7. Traço técnico por cima
Camada de linha limpa (cotas, círculos, contorno da peça) que acompanha o corte e o arrasto da imagem, mas não recebe grão. No Objeto dá pra gerar as cotas a partir da própria peça.
**Já pronto:** `lines()` e `ln()` no protótipo.

### 8. Sorte com enquadramento
Hoje a Sorte muda o efeito, não o corte. Sortear uns 12 zooms fortes na imagem e ficar com o melhor pela nota de `core/composition.js`.

### 9. SVG dos jeitos que dá
Poeira é retângulo e Poro é círculo: os dois cabem em vetor, separados por cor, prontos pra riso, serigrafia e corte. Juntar blocos vizinhos da mesma cor antes, senão passa do limite.

### 10. Cor pelo que o olho vê
"Da imagem" procura a cor mais próxima em RGB. Em OKLab (espaço onde distância parece distância) os azuis e verdes erram menos.
**Onde:** `nearestIdx` em `engine.js` e `nearest` em `grain.js`.

### 11. Difusão de erro no PNG
Atkinson e Ostromoukhov têm uma cara que shader não faz, porque cada ponto depende do anterior. Rodar num Worker, só na exportação ou com a imagem parada. Em vídeo o padrão treme.

### 12. Ponto diferente por parte
No Objeto, cada material com seu jeito: corpo em poro, vidro chapado, fundo em peça. É o que segura a leitura nos pôsteres.

### 13. Passar de um jeito pro outro
O Revelar já sabe a ordem de cada pedaço. Em vez de nascer do fundo, nascer de outro jeito: a imagem começa em bloco e termina em fio.

### 14. Pixel sorting de verdade
Ordenar os pixels de cada trecho pelo brilho. Precisa de várias passadas em WebGL2 ou de compute shader em WebGPU. Deixar por último: é o que mais parece "efeito".

## Com a Suki

A câmera e o Kata falam a mesma língua: mesmos nomes de jeito, mesma paleta, mesmo ruído azul e "tamanho" e "força" com o mesmo sentido. Uma receita pequena em JSON (`mode`, `cell`, `force`, `contrast`, `seed`, tema) pode ir de um pro outro: testa no Kata, usa na câmera.

## Pesquisa

### Dither Boy
Lido na interface do app em 22/12/2026. O código não foi aberto e não há repositório público dele. São 74 estilos:

- **Difusão de erro (15):** Artifact Modulation, Atkinson, Burkes, Cracked Diffuse, Floyd-Steinberg, Fractal Diffuse, Gaussian, Jarvis-Judice-Ninke, Ostromoukhov, Sierra, Sierra Lite, Stevenson-Arce, Stucki, Two-Row Sierra, Vortex Diffusion
- **Ordenado (5):** Bayer Matrix, Bayer-Void, Bit Tone, Mosaic, Random Ordered
- **Glitch (17):** Artifact Modulation, Atkinson Line Modulation, Atkinson-VHS, Contrast Aware X/Y, Glitch, Modulated Diffuse X/Y, Ordered Modulation, Smooth Diffuse, Stucki Diffusion Lines, Uniform Modulation X/Y, Wave Modulation X/Y, Waveform, Waveform Alt
- **Padrão (15):** Alias Hatch, Block Tone, Camo, Checkers, Circle Grid, Crosshatch, Diamond, Diamond Grid, Gridlock/Traffic, Heart Grid, Ink Bleed, Pop Tone, Print Pattern, Square Mosaic, Stippling
- **Especiais (16):** Beehive, Diagonal, Displace Contour, Dotted Lines, Noise, Orb Diffuse, Orb Diffuse X/Y, Orb Matrix, Radial Burst, Radial Peaks, Sine Distort, Sine Wave Modulation, Thresholder, Topography, Vortex
- **Polígono (4):** Hexa, Low, Penta, Tri. **Básico (2):** Color Separation, Original
- **Camadas:** Epsilon Glow, JPEG Glitch, Chromatic, Subtexture, Diffraction Stars, Neo Glow, Orbs, Lens Curve, Lick, Stress Relief, Temporal Variation

Não aparece nenhum estilo com nome de ruído azul ou Riemersma. É onde o Kata já é diferente. Os nomes são referência de estudo; no Kata os jeitos têm nome próprio.

### Fontes que valem voltar

- [Surface-Stable Fractal Dithering](https://runevision.com/tech/dither3d): a base do Poro.
- [Ditherpunk, do Surma](https://surma.dev/things/ditherpunk/): Bayer, ruído azul e difusão, com código.
- [Datamoshing with Optical Flow](https://yaksoy.github.io/papers/SIGa23p-Datamosh.pdf), SIGGRAPH Asia 2023: ideia 2.
- [Flow e Smear no Leviathan](https://github.com/JosiahAlanLee/Leviathan/pull/314), dez/2026: a ideia 2 na prática, com os cuidados de piscada.
- [Mineral Collection, na Codrops](https://tympanus.net/codrops/2026/11/03/mineral-collection/), nov/2026: ponto pequeno e pouca cor pra não parecer joguinho.
- [ntsc-rs](https://ntsc.rs/): se um dia precisar de VHS real pra um cliente, usar o deles.

### Código dos outros

- Licença MIT ou Apache, dá pra usar mantendo o crédito: Dithermark, DITHERBOX, dither-dither, dither-me, satyarth/pixelsort, ntsc-rs.
- GPL, só pra estudar (copiar obriga a abrir o Kata na mesma licença): Dither Guy, didder, NTSCRT.
- As licenças vieram da pesquisa: conferir o arquivo LICENSE antes de copiar.

O código de `grain.js` foi escrito do zero pro Kata.

### O que não achei
Discussão boa no Reddit e palestra específica sobre modulação de imagem. No Medium, só um tutorial de displacement.
