# Estudo: dither, distorção e glitch

Material pra **somar** em dois projetos que já existem: a aba que está sendo feita no Kata e o software da câmera Suki. Junta a pesquisa de 22/12/2026, a leitura da interface do Dither Boy e o que os pôsteres e o protótipo da Suki ensinaram.

**Como usar**

- Isto é repertório, não especificação. O que a aba já tem e o que o Kenji já decidiu nela valem mais que qualquer sugestão daqui.
- Adicionar ao que já está feito. Não substituir, não recomeçar, não criar outra aba nem outro app.
- Antes de mexer: ler o que a aba (ou a câmera) já faz e separar em três listas: o que já tem, o que daqui melhora algo que já tem, o que daqui é novo.
- O Kenji aprovou o visual do protótipo da Suki e dos cinco jeitos (poeira, pelo, fatia, arrasto, poro). São os primeiros a entrar.
- Os trechos de GLSL são ponto de partida, escritos do zero. Todos compilam em WebGL2; o ajuste fino é no olho.

**Onde está cada coisa**

1. Direção visual
2. Os princípios que geram efeito bom
3. Dither: famílias, quando usar, código
4. Distorção: famílias, quando usar, código
5. Glitch e tempo
6. Cor
7. Como combinar: ordem e receitas
8. Controles
9. Técnica no Kata: loop, exportação, vídeo, celular
10. Ideias pra ir além
11. Mapa do Dither Boy
12. Outros softwares, código aberto e licenças
13. Fontes e o que não foi confirmado
14. Na câmera

---

## 1. Direção visual

O efeito constrói a forma. Textura colada por cima da imagem não entra.

- **Fora:** VHS, scanline de enfeite, RGB split, neon, papel amassado, grunge, qualquer cara de galeria de filtro do Photoshop.
- **Teste rápido:** se tirar o efeito e a composição continuar igual, ele era só filtro.
- O ponto muda de tamanho, lugar ou direção **por causa** da imagem.
- Área chapada é parte do desenho. Dither no quadro inteiro vira lama.

O que os pôsteres da Suki ensinaram:

1. Crop extremo ganha do objeto inteiro.
2. Corta e distorce antes, pontilha depois. O corte parece parte da imagem, não montagem.
3. Mistura de escalas de ponto no mesmo quadro: fino, grosso e chapado.
4. Traço técnico limpo por cima funciona. Traço "carcomido" parece xerox.
5. Poucas cores mandando. Na Suki: `#39a1d8`, `#ea4531`, `#f1efbf`, `#0a0a0a`, `#e6ff2f`. No Kata, sempre as do tema.
6. Tipo em cima de base chapada. Logo translúcido em textura some.

`explorations/suki-dither-engine.html` abre sozinho no navegador e mostra essa direção em movimento.

---

## 2. Os princípios que geram efeito bom

Quase todo efeito desta área é uma combinação de quatro perguntas. Trocar a resposta de uma delas já cria um efeito novo.

| Pergunta | Respostas possíveis |
|---|---|
| **De onde vem o limiar?** (o valor que decide se o pixel acende) | matriz Bayer, ruído azul, forma, linha, glifo, outra imagem, som |
| **Em que espaço ele mora?** | tela, superfície do objeto, contorno da imagem, bloco, faixa, polar |
| **O que muda ele?** | tom, detalhe, direção do contorno, movimento, profundidade, tempo |
| **O que acontece com a imagem antes?** | nada, corte, zoom por pedaço, esticada, onda, vórtice, outro instante |

Exemplos: ruído azul + contorno da imagem + direção = pelo. Ponto + superfície + profundidade = poro. Ruído azul + faixa + esticada = arrasto.

Três regras que separam o atual do datado:

- **Densidade desigual.** Detalhe onde a imagem tem informação, vazio onde não tem.
- **Uma ideia por peça.** Um efeito levado ao extremo é mais forte que cinco em 20%.
- **Movimento com motivo.** O padrão anda porque a forma andou. Ruído tremendo sozinho é chiado.

---

## 3. Dither

Quantizar é trocar cada pixel pela cor mais próxima da paleta, o que cria faixas. Dither troca a faixa por um padrão que o olho mistura.

### Famílias

| Família | Como decide | Cara | Shader | Vídeo |
|---|---|---|---|---|
| Limiar | corta no meio | pôster duro | ótimo | estável |
| Ruído branco | soma sorteio | chiado sujo | ótimo | treme se mudar por quadro |
| Bayer 2, 4, 8 | matriz repetida | xadrez, computador antigo | ótimo | muito estável |
| Ponto agrupado | ponto cresce com o tom | retícula de jornal | ótimo | estável |
| Ruído azul | matriz 64x64 ou 128x128 com pontos espalhados por igual | orgânico, sem gradinha | ótimo | estável com a matriz parada |
| Linha modulada | espessura ou onda segue o tom | gravura, cédula | ótimo | estável |
| Forma ou glifo | a célula vira forma escolhida pelo tom | ASCII, ícone, tipo | ótimo | estável |
| Floyd-Steinberg | empurra o erro pros vizinhos | fino, fotográfico, com "minhocas" | não | cintila |
| Atkinson | espalha só 6/8 do erro | contraste alto, MacPaint | não | cintila |
| JJN, Stucki | espalha pra 12 vizinhos | macio, um pouco borrado | não | cintila |
| Burkes, Sierra | entre os dois acima | meio-termo | não | cintila |
| Ostromoukhov | o peso muda com o tom | muito limpo no meio-tom | não | cintila |
| Riemersma | anda numa curva de Hilbert | orgânico, sem direção | não | razoável |
| Dot diffusion | blocos em ordem fixa | entre ordenado e difusão | dá, em passadas | mais estável |
| Busca binária direta | troca pixel até o erro mínimo | a melhor pra impressão | não | não serve |

**Regra prática:** o que é por pixel vai pro shader (limiar, Bayer, ruído azul, ponto, linha, forma). Difusão de erro é sequencial: vai pra um Web Worker, com imagem parada ou só na exportação.

### Funções de base dos trechos

```glsl
uniform sampler2D uImg;    // imagem de entrada, com mipmaps
uniform sampler2D uBlue;   // ruído azul 64x64, NEAREST, um canal
uniform vec2 uRes;
uniform float uCell;       // tamanho da casa em pixels de saída
uniform float uTh;         // tempo como ângulo, 0 a 2pi no loop
const float TAU = 6.28318531;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float blue(vec2 p) { return (texelFetch(uBlue, ivec2(mod(floor(p), 64.0)), 0).r * 255.0 + 0.5) / 256.0; }
vec3 img(vec2 px, float lod) { return textureLod(uImg, clamp(px / uRes, 0.0, 1.0), lod).rgb; }
float tone(vec2 px, float lod) { return dot(img(px, lod), vec3(0.2126, 0.7152, 0.0722)); }
// pra onde a imagem clareia; lida borrada, senão treme no detalhe
vec2 slope(vec2 px, float r) {
  float lod = max(0.0, log2(r));
  float c = tone(px, lod);
  return vec2(tone(px + vec2(r, 0.0), lod) - c, tone(px + vec2(0.0, r), lod) - c);
}
```

### Bayer sem textura

```glsl
float bayer2(vec2 p) { p = floor(mod(p, 2.0)); return p.x == p.y ? p.x * 0.25 : 0.75 - p.x * 0.25; }
float bayer8(vec2 p) {
  p = floor(p);
  return bayer2(p) + bayer2(floor(p / 2.0)) / 4.0 + bayer2(floor(p / 4.0)) / 16.0 + 1.0 / 128.0;
}
```

### Vários tons, com área chapada

O erro comum é pontilhar tudo. A `smoothstep` abaixo deixa liso o que está perto de uma cor pura.

```glsl
// devolve o índice da cor numa rampa de n + 1 cores
float level(float t, float th, float n) {
  float v = min(t, 0.9999) * n;
  float lo = floor(v);
  return lo + (smoothstep(0.08, 0.92, v - lo) > th ? 1.0 : 0.0);
}
```

Aumentar `0.08` dá mais chapado. É um bom controle pra expor ("Respiro").

### Bloco que se parte onde tem detalhe (poeira)

```glsl
float dust(vec2 px) {
  float s = uCell * 5.0;
  vec2 id = floor(px / s);
  for (int i = 0; i < 5; i++) {
    id = floor(px / s);
    vec2 c = (id + 0.5) * s;
    float lo = 1.0, hi = 0.0;
    for (int j = 0; j < 4; j++) {
      float b = tone(c + (vec2(float(j & 1), float(j >> 1)) - 0.5) * s * 0.95, 0.0);
      lo = min(lo, b);
      hi = max(hi, b);
    }
    if (hi - lo < 0.12) break;
    s *= 0.5;
  }
  return blue(id);
}
```

### Ruído penteado pelo contorno (pelo)

Média do ruído azul andando ao longo da forma. O nome técnico é LIC, line integral convolution.

```glsl
float hair(vec2 px, float len) {
  float acc = blue(px), n = 1.0;
  for (int k = 0; k < 2; k++) {
    vec2 p = px, last = vec2(0.0);
    for (int i = 0; i < 14; i++) {
      vec2 e = slope(p, max(2.0, uCell * 1.2));
      vec2 d = normalize(vec2(-e.y, e.x) + vec2(0.012, 0.0));
      if (k == 1) d = -d;
      if (i > 0 && dot(d, last) < 0.0) d = -d;
      last = d;
      p += d * len / 14.0;
      acc += blue(p);
      n += 1.0;
    }
  }
  // a média achata o ruído; o 5.5 devolve o contraste
  return clamp(0.5 + (acc / n - 0.5) * 5.5, 0.004, 0.996);
}
```

São umas 85 leituras por pixel: é o mais pesado do estudo.

### Ponto preso na superfície (poro)

Técnica *surface-stable fractal dithering*, do Rune Skovbo Johansen. O ponto acompanha o objeto, e a grade dobra ou se parte pra manter o espaço na tela.

```glsl
// uv: coordenada da superfície. Devolve posição na grade (xy) e transição (z)
vec3 stableGrid(vec2 uv, float spacing) {
  vec2 a = dFdx(uv), b = dFdy(uv);
  float grow = max(length(a), length(b)) * spacing;
  float L = -log2(max(grow, 1e-6));
  return vec3(uv * exp2(floor(L)), fract(L));
}
```

Onde o UV salta (borda de peça), `dFdx` dá um valor enorme e aparece uma risca. Usar a menor diferença entre os dois lados do pixel.

### Linha modulada

```glsl
// amp 0 = linha reta que engrossa; amp alto = a linha sobe com o relevo
float lines(vec2 px, float amp) {
  float t = tone(px, 2.0);
  float y = px.y / (uCell * 2.0) + t * amp;
  return step(abs(fract(y) - 0.5) * 2.0, t);
}
```

### Difusão de erro (Worker)

```
para cada linha y:
  dir = par ? esquerda pra direita : direita pra esquerda     (serpentina)
  para cada x nessa direção:
    velho = img[x, y];  novo = cor mais próxima;  img[x, y] = novo
    erro = (velho - novo) * força
    Floyd-Steinberg: frente 7/16 | embaixo: atrás 3/16, reto 5/16, frente 1/16
    Atkinson: 1/8 em cada: frente, frente+1, embaixo (atrás, reto, frente), 2 linhas abaixo
```

- Serpentina tira a diagonal penteada.
- Força entre 60 e 85% limpa e dá contraste. Acima de 100% vira glitch.
- **Difusão modulada:** somar uma onda ou outra imagem ao limiar enquanto difunde. É o que gera os desenhos orgânicos da família Glitch do Dither Boy, pelo que a cara e os nomes indicam.

### O que mais pesa na qualidade

1. **Preparar a imagem.** Níveis usando a faixa toda, contraste local, borrão leve pra matar sujeira de JPEG. Pesa mais que o algoritmo.
2. **Tamanho do ponto.** Reduzir antes, ampliar por número inteiro sem interpolar.
3. **Luz linear ou sRGB.** Pontilhar direto em sRGB clareia os meios-tons. Linearizar antes dá o tom fiel. Pra pôster, o "errado" às vezes fica melhor: tratar como escolha.
4. **Matriz parada em vídeo.** O que se mexe é a imagem.

---

## 4. Distorção

Distorcer é mudar **de onde** o pixel lê a imagem. Tudo aqui acontece antes do dither.

| Família | Princípio | Quando fica bom |
|---|---|---|
| Corte e zoom por pedaço | retângulos recursivos, cada um com enquadramento próprio | retrato, produto, objeto |
| Esticar (pixel stretch) | depois de um ponto, a leitura quase para | silhueta forte sobre fundo liso |
| Domain warping | ruído distorce a coordenada, e o resultado distorce de novo | fundo, forma orgânica |
| Displacement | outra imagem empurra o pixel | tipo, retrato |
| Vidro canelado | faixas que repetem a leitura como lente | foto com cor forte |
| Vórtice, onda | gira ou ondula pela distância | tipo, forma simples |
| Polar | troca x e y por ângulo e raio | loop, túnel, capa |
| Espelho, caleidoscópio | dobra a coordenada | objeto, padrão |
| Kuwahara | escolhe a vizinhança mais lisa | simplificar foto antes do dither |
| Voronoi | células a partir de pontos | mosaico |
| Pixel sorting | ordena os pixels de cada trecho | pouco, e com máscara |

```glsl
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// domain warping que fecha o loop: o tempo anda num círculo
vec2 warp(vec2 uv, float amt) {
  vec2 o = vec2(cos(uTh), sin(uTh)) * 0.35;
  vec2 q = vec2(vnoise(uv * 3.0 + o), vnoise(uv * 3.0 + o + 17.0)) - 0.5;
  vec2 r = vec2(vnoise(uv * 3.0 + q * 4.0), vnoise(uv * 3.0 + q * 4.0 + 31.0)) - 0.5;
  return uv + r * amt;
}
// depois do pivô a leitura estica até quase parar; hold de 0 a 1
float stretch(float x, float pivot, float reach, float hold) {
  float w = max(0.0, x - pivot) / reach;
  return x <= pivot ? x : pivot + reach * mix(w, w / (1.0 + w), hold);
}
// vidro canelado: n faixas, cada uma uma lente
vec2 reeded(vec2 uv, float n, float amt) {
  float f = fract(uv.x * n) - 0.5;
  return vec2(uv.x + f * f * f * 8.0 * amt / n, uv.y);
}
vec2 swirl(vec2 uv, float turns, float radius) {
  vec2 p = uv - 0.5;
  float a = turns * TAU * smoothstep(radius, 0.0, length(p));
  return mat2(cos(a), -sin(a), sin(a), cos(a)) * p + 0.5;
}
```

**Corte recursivo:** começar com o quadro inteiro, cortar num ponto sorteado, repetir no pedaço onde o pixel caiu, de 3 a 9 vezes. Cada pedaço sorteia zoom, deslocamento, tamanho de ponto e instante. Alinhar os cortes numa grade de 24 é o que dá rigor. Cortar no lado mais comprido evita tira fina demais.

**Leitura fora da imagem:** voltar espelhado (`abs(mod(p + 1.0, 2.0) - 1.0)`). Cor de borda esticada sem querer parece defeito.

---

## 5. Glitch e tempo

Glitch bom hoje é erro com estrutura: bloco, faixa, instante trocado. O que envelheceu foi o glitch de sinal de TV.

| Efeito | Princípio | Observação |
|---|---|---|
| Slit-scan | cada linha ou coluna mostra outro instante | guardar quadros num `TEXTURE_2D_ARRAY` |
| Instantes por corte | cada pedaço mostra outro instante | versão gráfica do slit-scan |
| Datamosh | o movimento de um vídeo empurra a imagem de outro | em tempo real, fluxo óptico no lugar dos vetores do codec |
| Feedback | o quadro anterior, transformado, volta como entrada | dois framebuffers alternados; não fecha loop sozinho |
| Bloco JPEG | muda a quantização em blocos 8x8 | bom em bloco grande e poucas cores |
| Reação-difusão | duas substâncias simuladas (Gray-Scott) | manchas e labirintos; o Kata já tem Reação |

**Fluxo óptico** mede pra onde cada pedaço andou entre dois quadros. Lucas-Kanade em 2 ou 3 níveis de tamanho cabe em WebGL2. Zerar onde a conta não explica a mudança (corte, piscada de luz), senão o quadro inteiro escorre.

**Segurança:** nada de clarão em tela cheia mais de 3 vezes por segundo.

---

## 6. Cor

- **Poucas e mandando.** De 3 a 6 cores com luminosidade bem separada.
- **Uma cor domina,** uma contrasta, o resto apoia. Cinco cores com o mesmo peso viram confete.
- **Rampa por tom** é o jeito mais seguro de aplicar o tema: escuro numa ponta, claro na outra.
- **Tema fora de ordem** (trocar duas cores no meio da rampa) dá cara de serigrafia e solarização.
- **Cor da imagem:** procurar a mais próxima em OKLab, onde distância numérica parece distância pro olho. Em RGB, azuis e verdes erram muito.
- **Cor por região:** corpo numa rampa, fundo em outra. É o que segura a leitura nos pôsteres.
- **Riso e serigrafia:** uma camada de 1 bit por tinta, com padrão ou ângulo diferente em cada uma pra evitar moiré.

```glsl
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 oklab(vec3 srgb) {
  vec3 c = toLinear(srgb);
  vec3 m = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
                dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
                dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  m = pow(m, vec3(1.0 / 3.0));
  return vec3(dot(m, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
              dot(m, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
              dot(m, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
```

---

## 7. Como combinar

### Ordem que funciona

1. Enquadrar (zoom forte, crop)
2. Níveis e contraste
3. Simplificar, se for foto (borrão leve ou Kuwahara)
4. Cortar e distorcer
5. Reduzir pro tamanho do ponto
6. Dither com a paleta
7. Traço limpo e tipo por cima
8. Ampliar sem interpolar e exportar

Distorcer **depois** do dither entorta os pontos e gera moiré. Só fazer de propósito.

### Receitas

| Nome | Montagem | Por que funciona |
|---|---|---|
| Olho gigante | crop extremo + poro + 2 cores | o ponto vira volume |
| Retrato partido | 6 cortes + zoom diferente + ruído azul em 3 tamanhos | escala faz a hierarquia |
| Escorrido | silhueta em fundo chapado + esticar num eixo + ruído azul alongado | um gesto só |
| Penteado | foto simplificada + pelo comprido + 3 cores | a forma aparece pela direção |
| Quase vazio | poeira com respiro alto | 70% chapado, detalhe só no foco |
| Cédula | linha modulada seguindo o contorno + 1 cor sobre fundo forte | gravura sem fantasia de antigo |
| Tipo em relevo | texto como mapa de displacement + linha | a letra aparece sem ser escrita |
| Vidro e grão | vidro canelado + ruído azul fino | lente e ponto em escalas opostas |
| Três instantes | corte recursivo + vídeo atrasado por pedaço | movimento lido como layout |
| Corpo e fundo | poro no objeto, chapado no vidro, bloco no fundo | cada parte com seu material |

### O que evitar

- Mais de dois padrões de ponto competindo.
- Brilho em volta de pixel.
- Todos os controles no meio: o resultado é sempre morno.
- Mesmo tamanho de ponto no quadro inteiro, a não ser que seja a ideia.

---

## 8. Controles

Nomear pelo que a pessoa vê, não pelo algoritmo. Bons candidatos:

| Controle | O que faz |
|---|---|
| Jeito | família do padrão |
| Tamanho | casa do ponto |
| Força | o principal daquele jeito: comprimento, número de cortes, relevo |
| Respiro | quanto fica chapado |
| Contraste e brilho | preparação da imagem |
| Direção | horizontal, vertical, contorno, centro |
| Escalas | um tamanho só ou vários no quadro |
| Onde | tudo, objeto, fundo, pintura |
| Modular | nada, onda, linhas, vórtice, contorno |
| Sorte | outra combinação boa, não uma qualquer |

- **Um controle de força por jeito**, com significado próprio, vale mais que seis sliders iguais pra todos.
- **Presets no extremo.** Quem abre precisa ver o efeito no máximo e recuar.
- **Sorte com curadoria:** sortear dentro de faixas que ficam boas, e incluir o enquadramento. `core/composition.js` já dá nota pra composição.
- Seguir as regras de controle do `CLAUDE.md` (segmented, stepper, slider, switch).

---

## 9. Técnica no Kata

**Tamanho**
- Medir sempre em casas (`uCell`), nunca em pixel. Um sorteio que usava pixel fez o PNG grande sair diferente da prévia.

**Loop**
- O tempo entra só como `sin(uTh)` e `cos(uTh)`. Dá pra testar: quadro do início igual ao do fim.
- Efeito com memória (feedback, reação, fluxo) não fecha sozinho. Precisa de emenda entre o fim e o começo, como a Reação faz em `recFrame`.

**Ruído azul**
- Textura 64x64 com `NEAREST` e `texelFetch`. Interpolado, vira cinza.
- Dá pra gerar uma vez com void-and-cluster e guardar em base64 (4 KB). Uma pronta está em `BLUE_B64`, no `grain.js` da branch `textura-dithers`.

**Exportação**
- PNG sem perda, ampliado por número inteiro.
- Vídeo comum guarda a cor em metade da resolução (4:2:0) e apaga ponto de 1 pixel. Usar ponto de 2 a 4 pixels no mínimo e taxa alta.
- Rede social recomprime: ponto maior sobrevive.
- SVG serve pra bloco, círculo, linha e forma. Juntar vizinhos da mesma cor antes.

**Celular**
- O custo é leitura de textura por pixel. Até umas 30 costuma ser tranquilo; acima disso, reduzir a resolução interna e ampliar sem interpolar. É estimativa: medir em aparelho real.
- Fazer a parte cara uma vez, guardar numa textura e usar nas passadas seguintes.

**WebGPU**
- Só compensa pra pixel sorting de verdade e difusão em paralelo. O resto cabe em WebGL2.

**Regras da casa**
- Nada pago, biblioteca vendorizada em `src/vendor/`, texto em `pt` e `en`.

---

## 10. Ideias pra ir além

Nada disto está no site. As cinco primeiras são as que mais mudam o resultado.

1. **Poro num objeto 3D girando.** O ponto acompanha a peça e não cresce quando chega perto. No protótipo: `ST==3`.
2. **Movimento que borra.** Fluxo óptico na câmera ou no vídeo: só quem se mexe escorre.
3. **Um instante por corte.** Guardar uns 12 quadros, e a pessoa aparece em vários momentos na mesma imagem. No protótipo: `push()` e `HI`.
4. **Jeito no pincel.** Pintar onde vai ponto fino, onde vai bloco, onde fica chapado.
5. **Ponto diferente por parte.** Rosto, roupa e fundo, ou cada material do objeto, com seu padrão.
6. **Modular o limiar.** Somar onda, linha, vórtice ou contorno a qualquer jeito. Multiplica tudo que já existe com um controle só.
7. **A forma vira o ponto.** Usar as formas do Kata, um ícone colado ou uma letra no lugar da bolinha.
8. **Traço técnico por cima.** Cotas, círculos e contorno que acompanham o corte, mas não recebem ponto. No protótipo: `lines()`.
9. **Passar de um jeito pro outro.** Começa em bloco e termina em fio, em vez de surgir do fundo.
10. **Sorte que enquadra.** Testar uns 12 crops fortes e ficar com o de melhor nota.
11. **Som no limiar.** Grave muda o tamanho, agudo muda o respiro.
12. **Tipo como mapa.** Um texto escondido entorta o padrão e só aparece na distorção.
13. **Separação pronta pra impressão.** Uma camada de 1 bit por tinta, em SVG ou PNG.
14. **Difusão modulada na exportação.** Atkinson e Ostromoukhov com onda no limiar, num Worker.
15. **Receita em JSON.** Os ajustes viram um arquivo pequeno que vai do Kata pra câmera da Suki e volta.

### Código pronto pra aproveitar

Os cinco jeitos já funcionam na branch `textura-dithers`, em `src/modules/texture/grain.js`. Foram ligados na aba Textura como teste. Trazer o shader e os controles pra dentro da aba em andamento, adaptando ao que ela já usa. Não juntar a branch inteira sem olhar, porque ela mexe em `texture/engine.js` e `texture/index.js`.

- Ler sem trocar de branch: `git show origin/textura-dithers:src/modules/texture/grain.js`
- Ver tudo que a branch mudou: `git diff origin/main...origin/textura-dithers -- src/modules tests`

**Do estudo pro código.** O que cada jeito pegou da pesquisa e o que dá pra reaproveitar sozinho, mesmo se a aba já tiver algo parecido:

| No código | Veio de | O que mudei | Reaproveitar em |
|---|---|---|---|
| `dust()` poeira | ruído azul + densidade desigual | o bloco se parte onde o tom muda | mosaico, ícones, qualquer grade |
| `hair()` pelo | LIC | anda pelo contorno e puxa a imagem junto | traço, hachura, texto |
| `slice()` fatia | corte recursivo + slit-scan | cada corte com zoom, ponto e instante próprios | layout, vídeo, transição |
| `pull()` arrasto | pixel stretch | a leitura quase para, em vez de borrar | texto, câmera |
| `pore()` poro | dither preso na superfície | usa o relevo do tom no lugar do 3D | objeto 3D, com a versão original |
| `ink()` | rampa por tom + respiro | área chapada perto da cor pura | todo dither da aba |
| `slope()` | imagem borrada por mipmap | contorno sem tremer | tudo que segue a forma |
| `blueNoise()` | void-and-cluster | matriz pronta em 4 KB | trocar por Bayer em qualquer lugar |
| `ensurePre2` em `engine.js` | slit-scan | a mesma imagem meia volta depois | efeitos com dois instantes |

Se a aba e este código fizerem a mesma coisa, comparar os dois na tela com a mesma imagem e ficar com o melhor, ou juntar as partes boas. As ideias novas são a lista logo acima, de 1 a 15.

Já conferido lá: loop fechando, PNG grande e as três entradas (ruído, preset, foto). Falta: gravar vídeo, câmera ao vivo e velocidade em celular.

---

## 11. Mapa do Dither Boy

Lido na interface do app em 22/12/2026. O código não foi aberto e não há repositório público. São 74 estilos:

- **Difusão de erro (15):** Artifact Modulation, Atkinson, Burkes, Cracked Diffuse, Floyd-Steinberg, Fractal Diffuse, Gaussian, Jarvis-Judice-Ninke, Ostromoukhov, Sierra, Sierra Lite, Stevenson-Arce, Stucki, Two-Row Sierra, Vortex Diffusion
- **Ordenado (5):** Bayer Matrix, Bayer-Void, Bit Tone, Mosaic, Random Ordered
- **Glitch (17):** Artifact Modulation, Atkinson Line Modulation, Atkinson-VHS, Contrast Aware X/Y, Glitch, Modulated Diffuse X/Y, Ordered Modulation, Smooth Diffuse, Stucki Diffusion Lines, Uniform Modulation X/Y, Wave Modulation X/Y, Waveform, Waveform Alt
- **Padrão (15):** Alias Hatch, Block Tone, Camo, Checkers, Circle Grid, Crosshatch, Diamond, Diamond Grid, Gridlock/Traffic, Heart Grid, Ink Bleed, Pop Tone, Print Pattern, Square Mosaic, Stippling
- **Especiais (16):** Beehive, Diagonal, Displace Contour, Dotted Lines, Noise, Orb Diffuse, Orb Diffuse X/Y, Orb Matrix, Radial Burst, Radial Peaks, Sine Distort, Sine Wave Modulation, Thresholder, Topography, Vortex
- **Polígono (4):** Hexa, Low, Penta, Tri. **Básico (2):** Color Separation, Original
- **Camadas:** Epsilon Glow, JPEG Glitch, Chromatic, Subtexture, Diffraction Stars, Neo Glow, Orbs, Lens Curve, Lick, Stress Relief, Temporal Variation

**O que aprender com ele**
- Poucos algoritmos de base geram muitos estilos: a maior parte parece ser base + modulação + direção.
- Pilha de efeitos que dá pra reordenar.
- Animar a partir de imagem parada, com variação controlada.
- Paletas que se compartilham e a pessoa desenhando o próprio padrão.

**Onde o Kata pode ser diferente**
- Nenhum estilo com nome de ruído azul ou Riemersma.
- Não vi padrão preso em objeto 3D, nem ponto que segue contorno ou movimento.
- O Kata é grátis, abre no navegador e já tem objeto, texto, pincel, som e câmera.

Os nomes ficam como referência. No Kata, cada jeito tem nome e cara próprios.

---

## 12. Softwares e código aberto

| Nome | O que é | Licença | Pra que olhar |
|---|---|---|---|
| Dithermark | web, WebGL | MIT | muitos dithers e cor, código legível |
| DITHERBOX | web, WebGL2 | MIT | pilha com riso, halftone e CRT |
| dither-dither | web component | MIT | ruído azul em vídeo |
| dither-me | web, WebGL | Apache-2.0 | GLSL enxuto |
| ditherdance | biblioteca npm | Apache-2.0 | gradiente ordenado |
| DITHER-DOT | web, WASM | MIT | GIF |
| satyarth/pixelsort | Python | MIT | regras de intervalo do pixel sorting |
| ntsc-rs | Rust, web e plugin | MIT, ISC ou Apache-2.0 | VHS de verdade, se um cliente pedir |
| dither (makeworld) | biblioteca Go | MPL-2.0 | difusão correta em luz linear |
| Dither Guy | desktop, Python | GPL-3.0 | só estudar |
| didder | linha de comando, Go | GPL-3.0 | só estudar |
| NTSCRT | desktop | GPL-3.0 | só estudar |

- MIT, ISC e Apache: dá pra usar mantendo o crédito.
- MPL: mudanças nos arquivos deles ficam abertas.
- GPL: copiar obriga a abrir o Kata na mesma licença.
- As licenças vieram da pesquisa. Conferir o arquivo LICENSE antes de copiar qualquer coisa.

Pagos, como referência de controle: Pixel Sorter 4, Datamosh 2 e RetroDither, da aescripts, no After Effects.

---

## 13. Fontes

- [Surface-Stable Fractal Dithering](https://runevision.com/tech/dither3d), Rune Skovbo Johansen: base do poro.
- [Ditherpunk](https://surma.dev/things/ditherpunk/), Surma: Bayer, ruído azul e difusão, com código.
- [Datamoshing with Optical Flow](https://yaksoy.github.io/papers/SIGa23p-Datamosh.pdf), SIGGRAPH Asia 2023.
- [Flow e Smear no Leviathan](https://github.com/JosiahAlanLee/Leviathan/pull/314), dez/2026: fluxo óptico na prática, com os cuidados de piscada.
- [Mineral Collection](https://tympanus.net/codrops/2026/11/03/mineral-collection/), Codrops, nov/2026: ponto pequeno e pouca cor pra não parecer joguinho.
- [ntsc-rs](https://ntsc.rs/).
- Pra procurar pelo nome: devlog de Return of the Obra Dinn (Lucas Pope, TIGSource, 2017), sobre dither estável com a câmera girando; artigos do Inigo Quilez sobre domain warping; OKLab, do Björn Ottosson; Maxime Heckel sobre dithering em shader.

**Não confirmado**
- Como o Dither Boy faz cada estilo por dentro. O que está aqui vem de nome, interface e aparência.
- Números de desempenho em celular.
- Não apareceu discussão boa no Reddit nem palestra específica sobre modulação de imagem. No Medium, só um tutorial de displacement.

---

## 14. Na câmera

O mesmo material entra no software da Suki que já existe, como estilos novos. A foto sai da câmera já com o efeito.

**O que muda em relação ao Kata**
- Os trechos daqui são WebGL2. O chip gráfico do Raspberry Pi Zero 2 W só vai até OpenGL ES 2.0, então o código não roda direto lá.
- A conta é a mesma. O caminho sugerido é reescrever em C, dividindo a imagem entre os quatro núcleos. Se a câmera usar outra placa, conferir antes.
- Difusão de erro, que é ruim em shader, é boa aqui: foto parada e processador. Atkinson e Ostromoukhov entram fácil.

**Como somar**
1. Ler o software atual: como captura, como mostra na tela, como salva.
2. Colocar o efeito entre a captura e a tela, sem mudar o resto.
3. Começar por Poeira numa foto parada e medir o tempo no aparelho. Esse número decide o resto.
4. Depois ao vivo, em imagem pequena. No disparo, o mesmo estilo na imagem grande.
5. Fatia e Arrasto são leves. Poro vem depois. Pelo por último: se travar, prévia simples e foto completa.

**Regras**
- Ponto em proporção da imagem, nunca em pixel, pra foto sair igual à tela.
- Contraste automático antes do efeito. É o que mais decide se fica bom.
- Guardar sempre a foto limpa junto.
- Salvar em PNG. JPEG suja o ponto.
- Um controle troca o estilo, outro muda a força. Todo estilo precisa ficar bonito com a força no meio.
- Salvar a receita em JSON (`mode`, `cell`, `force`, `contrast`, `seed`, cores), a mesma do Kata, pra um ajuste feito num lugar funcionar no outro.

**Tela:** e-paper demora pra atualizar, então não serve pra prévia ao vivo. Com ela, a foto se revela depois do clique e os controles mudam a imagem parada. Com LCD colorido, tudo acontece ao vivo.
