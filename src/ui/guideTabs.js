// O guia de cada aba: o que ela faz, por onde começar e o melhor truque.
// Cada parada: [onde aponta, pt, en]. 'art' é a arte; o resto é a seção do
// painel (no celular, o botão dela na barra de baixo) ou um seletor.
export const ART = ['.gi-preview-wrap', '.mo-preview-wrap', '.vt-preview-wrap'];
export const TAB_STOPS = {
  'grid-icons': [
    ['art', ['Azulejo faz ícones', 'Monta desenhos num grid de formas simples. Clique numa forma pra trocar, girar ou mudar a cor.'], ['Tile makes icons', 'Builds drawings on a grid of simple shapes. Click a shape to swap it, rotate it or change its color.'],
      ['Azulejo faz ícones', 'Monta desenhos num grid de formas simples. Toque em Editar pra trocar, girar ou mudar a cor das formas.'], ['Tile makes icons', 'Builds drawings on a grid of simple shapes. Tap Edit to swap, rotate or recolor the shapes.']],
    ['grid', ['Comece pelo Grid', 'Mais células, mais detalhe. Simetria deixa o desenho espelhado.'], ['Start with the Grid', 'More cells, more detail. Symmetry mirrors the drawing.']],
    ['reference', ['Use um desenho seu', 'Envie uma imagem ou desenhe, e o Kata refaz com as formas.'], ['Use your own drawing', 'Upload an image or draw one, and Kata rebuilds it with shapes.']],
  ],
  mosaic: [
    ['art', ['Mosaico faz estampas', 'Preenche o canvas com formas. Serve pra fundo, papel e tecido.'], ['Mosaic makes patterns', 'Fills the canvas with shapes. Works for backgrounds, paper and fabric.']],
    ['ms-density', ['Densidade', 'Quantas células recebem uma forma.'], ['Density', 'How many cells get a shape.']],
    ['ms-seam', ['Padrão seamless', 'Liga uma borda na outra, pra estampa repetir sem mostrar o corte.'], ['Seamless pattern', 'Joins the edges, so the pattern repeats without a visible cut.']],
  ],
  texture: [
    ['art', ['Textura faz dither', 'Converte a imagem em pontos ou formas.'], ['Texture makes dither', 'Converts the image into dots or shapes.']],
    ['source', ['Fonte da imagem', 'Um noise pronto, uma imagem, um vídeo ou a sua câmera.'], ['Image source', 'Ready-made noise, an image, a video or your camera.']],
    ['tx-texture', ['Troque o modo', 'Halftone, linhas, dither e outros.'], ['Change the mode', 'Halftone, lines, dither and more.']],
  ],
  object: [
    ['art', ['Objeto é um cubo em 3D', 'Também abre foto, modelo e scan. Arraste pra girar.'], ['Object is a 3D cube', 'Also opens photos, models and scans. Drag to turn it.']],
    ['shape', ['Troque a forma', 'Cubo, pirâmide, esfera, parede e outras.'], ['Change the shape', 'Cube, pyramid, sphere, wall and more.']],
    ['apart', ['Separar as peças', 'Afasta as peças do centro.'], ['Separate the pieces', 'Moves the pieces away from the center.']],
  ],
  gradient: [
    ['art', ['Gradiente', 'Gradiente animado, em mesh ou em formas.'], ['Gradient', 'Animated gradient, as mesh or shapes.']],
    ['gradient', ['Mude o movimento', 'Tamanho das manchas, turbulência, direção e velocidade.'], ['Change the movement', 'Blob size, turbulence, direction and speed.']],
    ['grid', ['Resolução', 'Resolução alta vira um pontilhado fino. Baixa, formas grandes.'], ['Resolution', 'High resolution gives a fine dither. Low gives big shapes.']],
  ],
  data: [
    ['art', ['Dataviz faz gráficos', 'Cole uma planilha ou abra um CSV ou Excel.'], ['Dataviz makes charts', 'Paste a spreadsheet or open a CSV or Excel file.']],
    ['da-model', ['Comece por um modelo', 'Cada um já vem com gráfico, cor e efeito. Depois dá pra mexer em tudo.'], ['Start from a template', 'Each one comes with chart, color and effect. Then you can change everything.']],
    ['source', ['Troque pelos seus dados', 'Abra um CSV ou Excel, cole a tabela ou digite. Título e nomes também ficam aqui.'], ['Swap in your own data', 'Open a CSV or Excel file, paste a table or type it. Title and names live here too.']],
    ['da-symbols', ['Abas do painel', 'Layout, desenho, ícones, cores, textos, efeitos e movimento.'], ['Panel tabs', 'Layout, shape, icons, colors, text, effects and motion.']],
  ],
  illusion: [
    ['art', ['Labirinto faz ilusão de óptica', 'Túneis, espirais, moiré e figuras impossíveis.'], ['Maze makes optical illusions', 'Tunnels, spirals, moiré and impossible figures.']],
    ['il-figure', ['Escolha a figura', 'Cada uma tem os próprios ajustes logo embaixo.'], ['Pick a figure', 'Each one has its own settings right below.']],
    ['il-mix', ['Misture duas', 'Coloca outra figura por cima da primeira.'], ['Mix two', 'Lays another figure on top of the first.']],
  ],
  type: [
    ['art', ['Fontes faz lettering', 'Monta palavras com formas numa grade.'], ['Type makes lettering', 'Builds words from shapes on a grid.']],
    ['source', ['Escreva sua palavra', 'Troque o texto, o peso ou envie uma fonte sua.'], ['Write your word', 'Change the text, the weight, or upload your own font.']],
    ['tp-motion', ['Animação', 'Onda, queda, digitação e outros. Exporta em vídeo e GIF.'], ['Animation', 'Wave, fall, typing and more. Exports video and GIF.']],
  ],
  sound: [
    ['art', ['Som é um visualizador de áudio', 'As formas seguem o volume e as frequências.'], ['Sound is an audio visualizer', 'The shapes follow volume and frequency.']],
    ['source', ['Comece com um som', 'Envie um áudio ou ligue o microfone. Nada sai do seu aparelho.'], ['Start with a sound', 'Upload audio or turn on the mic. Nothing leaves your device.']],
    ['audio', ['Ajuste a reação', 'Sensibilidade, rastro e simetria.'], ['Change the reaction', 'Sensitivity, trail and symmetry.']],
  ],
  video: [
    ['art', ['Espelho converte vídeo em formas', 'Funciona ao vivo na câmera ou com um vídeo.'], ['Mirror converts video to shapes', 'Works live on the camera or with a video.']],
    ['source', ['Ligue a câmera', 'Ou envie um vídeo. Nada sai do seu aparelho.'], ['Turn on the camera', 'Or upload a video. Nothing leaves your device.']],
    ['effects', ['Rastro e simetria', 'O rastro segura os quadros anteriores. A simetria espelha a imagem.'], ['Trail and symmetry', 'Trail holds previous frames. Symmetry mirrors the image.']],
  ],
  studio: [
    ['art', ['Studio edita suas fotos', 'Distorça, use dither e misture camadas. A foto não sai do seu aparelho.'], ['Studio edits your photos', 'Distort, dither and mix layers. The photo never leaves your device.']],
    [['.pp-tab[data-tab="fx"]', '.ph-easy', '.ph-picker'], ['Escolha um efeito', 'Os ajustes dele abrem na hora. Dá pra somar vários.'], ['Pick an effect', 'Its settings open right away. You can stack several.']],
    [['.pp-tab[data-tab="add"]', '.ph-more-b', '#ph-rail-add'], ['Some camadas', 'Junte fotos, textos e formas, uma por cima da outra.'], ['Add layers', 'Stack photos, text and shapes on top of each other.']],
  ],
  camera: [
    [['.cm-lists', '.cm-gate-acts'], ['Câmera com efeito', 'Escolha um pronto ou um efeito. Ele aparece na câmera na hora.'], ['Camera with effects', 'Pick a preset or an effect. It shows on the camera right away.']],
    [['.cm-shutter'], ['Foto ou vídeo', 'O botão tira a foto ou grava, já com o efeito.'], ['Photo or video', 'The button takes the photo or records, effect included.']],
    [['.cm-bar'], ['Ajuste o efeito', 'Os controles mudam a força, a cor e o acabamento.'], ['Adjust the effect', 'The controls change the strength, color and finish.']],
  ],
  gallery: [
    [['.gl-grid > *', '.gl-page'], ['Galeria', 'Abra uma peça pra continuar de onde parou. Elas ficam só neste navegador.'], ['Gallery', 'Open a piece to keep working on it. They stay only in this browser.']],
  ],
};
