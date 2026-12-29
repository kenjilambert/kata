// O guia de cada aba: o que ela faz, por onde começar e o melhor truque.
// Cada parada: [onde aponta, pt, en]. 'art' é a arte; o resto é a seção do
// painel (no celular, o botão dela na barra de baixo) ou um seletor.
export const ART = ['.gi-preview-wrap', '.mo-preview-wrap', '.vt-preview-wrap'];
export const TAB_STOPS = {
  'grid-icons': [
    ['art', ['Azulejo faz ícones', 'Monta desenhos num grid de formas simples. Bom pra logo, ícone e estampa.'], ['Tile makes icons', 'Builds drawings on a grid of simple shapes. Good for logos, icons and prints.']],
    ['grid', ['Comece pelo Grid', 'Mais células, mais detalhe. Simetria deixa o desenho espelhado.'], ['Start with the Grid', 'More cells, more detail. Symmetry mirrors the drawing.']],
    ['reference', ['Use um desenho seu', 'Envie uma imagem ou desenhe, e o Kata refaz com as formas.'], ['Use your own drawing', 'Upload an image or draw one, and Kata rebuilds it with shapes.']],
  ],
  mosaic: [
    ['art', ['Mosaico faz estampas', 'Enche a tela inteira de formas. Bom pra fundo, papel e tecido.'], ['Mosaic makes patterns', 'Fills the whole canvas with shapes. Good for backgrounds, paper and fabric.']],
    ['ms-density', ['Mais cheio ou mais vazio', 'A densidade diz quantas células ganham uma forma.'], ['Full or empty', 'Density sets how many cells get a shape.']],
    ['ms-seam', ['Deixe seamless', 'Liga uma borda na outra, pra estampa repetir sem mostrar o corte.'], ['Make it seamless', 'Joins the edges, so the pattern repeats without a visible cut.']],
  ],
  texture: [
    ['art', ['Textura faz dither', 'Troca cada pedaço da imagem por um ponto ou uma forma.'], ['Texture makes dither', 'Swaps each bit of the image for a dot or a shape.']],
    ['source', ['Escolha de onde vem', 'Um noise pronto, uma imagem, um vídeo ou a sua câmera.'], ['Pick where it comes from', 'Ready-made noise, an image, a video or your camera.']],
    ['tx-texture', ['Troque o modo', 'Halftone, linhas, dither: cada um desenha os tons de outra forma.'], ['Change the mode', 'Halftone, lines, dither: each one draws the tones in its own way.']],
  ],
  object: [
    ['art', ['Objeto é um cubo em 3D', 'Um cubo mágico que se mexe de verdade. Arraste pra girar.'], ['Object is a 3D cube', 'A puzzle cube that really moves. Drag to turn it.']],
    ['shape', ['Troque a forma', 'Cubo, pirâmide, esfera, parede e outras.'], ['Change the shape', 'Cube, pyramid, sphere, wall and more.']],
    ['apart', ['Desmonte tudo', 'Solte as peças e veja o objeto se abrir.'], ['Take it apart', 'Let the pieces loose and watch it open up.']],
  ],
  gradient: [
    ['art', ['Gradiente mistura cores', 'Um gradiente que se move, desenhado com formas.'], ['Gradient mixes colors', 'A moving gradient, drawn with shapes.']],
    ['gradient', ['Mude o movimento', 'Tamanho das manchas, turbulência, direção e velocidade.'], ['Change the movement', 'Blob size, turbulence, direction and speed.']],
    ['grid', ['Do bloco ao grão', 'Resolução alta vira um pontilhado fino. Baixa, formas grandes.'], ['From blocks to grain', 'High resolution gives a fine dither. Low gives big shapes.']],
  ],
  data: [
    ['art', ['Dataviz desenha a sua tabela', 'Cole uma planilha ou abra um CSV ou Excel e ela vira arte.'], ['Dataviz draws your table', 'Paste a spreadsheet or open a CSV or Excel file and it turns into art.']],
    ['da-looks', ['Comece por um visual pronto', 'Cada um já vem com cor, luz e distorção. Depois dá pra mexer em tudo.'], ['Start from a ready look', 'Each one comes with color, light and distortion. Then you can change everything.']],
    ['da-chart', ['Escolha o gráfico', 'Do ponto cruz ao Sankey. Cada miniatura já usa os seus números.'], ['Pick the chart', 'From cross stitch to Sankey. Each thumbnail already uses your numbers.']],
    ['da-symbols', ['Escolha os ícones', 'Entram no lugar das peças ou por cima, e mudam com o valor. Logo abaixo ficam textura, ajustes e textos.'], ['Pick the icons', 'They replace the pieces or go on top, and change with the value. Texture, settings and text come right below.']],
  ],
  illusion: [
    ['art', ['Labirinto faz ilusão de óptica', 'Túneis, espirais e figuras que parecem não ter fim.'], ['Maze makes optical illusions', 'Tunnels, spirals and figures that seem to never end.']],
    ['il-figure', ['Escolha a figura', 'Cada uma tem os próprios ajustes logo embaixo.'], ['Pick a figure', 'Each one has its own settings right below.']],
    ['il-mix', ['Misture duas', 'Junte outra figura por cima e veja o que aparece.'], ['Mix two', 'Lay another figure on top and see what shows up.']],
  ],
  type: [
    ['art', ['Fontes desenha letras', 'Escreve palavras com as formas do Kata.'], ['Type draws letters', 'Writes words with the Kata shapes.']],
    ['source', ['Escreva sua palavra', 'Troque o texto, o peso ou envie uma fonte sua.'], ['Write your word', 'Change the text, the weight, or upload your own font.']],
    ['tp-motion', ['Faça ela se mexer', 'Onda, cair, escrever: depois é só gravar o vídeo.'], ['Make it move', 'Wave, fall, write: then just record the video.']],
  ],
  sound: [
    ['art', ['Som desenha o que ouve', 'As formas sobem e descem com a música ou com a sua voz.'], ['Sound draws what it hears', 'The shapes rise and fall with the music or your voice.']],
    ['source', ['Comece com um som', 'Envie um áudio ou ligue o microfone. Nada sai do seu aparelho.'], ['Start with a sound', 'Upload audio or turn on the mic. Nothing leaves your device.']],
    ['audio', ['Ajuste a reação', 'Sensibilidade, rastro e simetria mudam como ele responde.'], ['Change the reaction', 'Sensitivity, trail and symmetry change how it responds.']],
  ],
  video: [
    ['art', ['Espelho desenha você', 'Refaz a câmera ou um vídeo com as formas do Kata, ao vivo.'], ['Mirror draws you', 'Rebuilds your camera or a video with Kata shapes, live.']],
    ['source', ['Ligue a câmera', 'Ou envie um vídeo. Nada sai do seu aparelho.'], ['Turn on the camera', 'Or upload a video. Nothing leaves your device.']],
    ['effects', ['Deixe rastro', 'O movimento fica marcado na tela. Simetria espelha a cena.'], ['Leave a trail', 'Movement stays on screen. Symmetry mirrors the scene.']],
  ],
  studio: [
    ['art', ['Studio edita suas fotos', 'Distorça, use dither e misture camadas. A foto não sai do seu aparelho.'], ['Studio edits your photos', 'Distort, dither and mix layers. The photo never leaves your device.']],
    [['.pp-tab[data-tab="fx"]', '.ph-easy', '.ph-picker'], ['Escolha um efeito', 'Os ajustes dele abrem na hora. Dá pra somar vários.'], ['Pick an effect', 'Its settings open right away. You can stack several.']],
    [['.pp-tab[data-tab="add"]', '.ph-more-b', '#ph-rail-add'], ['Some camadas', 'Junte fotos, textos e formas, uma por cima da outra.'], ['Add layers', 'Stack photos, text and shapes on top of each other.']],
  ],
  gallery: [
    [['.gl-grid > *', '.gl-page'], ['Galeria guarda suas peças', 'Abra uma peça pra continuar de onde parou. Elas ficam só neste navegador.'], ['Gallery keeps your pieces', 'Open a piece to keep working on it. They stay only in this browser.']],
  ],
};
