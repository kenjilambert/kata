// Gera sobre/index.html, en/index.html e ja/index.html: a apresentação do Kata em texto, que
// é o que a busca consegue ler. Rodar com `node tools/make-about.mjs`.
import fs from 'node:fs';
import { TOPICS } from './busca.mjs';
import * as JP from './ja.mjs';
const SITE = 'https://kata.kenjilambert.com';
// os instaladores passam do limite do Cloudflare: moram no projeto kata-baixar, e o _redirects leva até lá
const GET = '/baixar/';
const T = {
  pt: {
    path: '/sobre/', html: 'pt-BR', locale: 'pt_BR', 
    title: 'O que é o Kata: gerador de padrões, dither e arte geométrica',
    desc: 'Onze modos pra criar padrões geométricos, dither, tipografia e arte com fotos, som e câmera no navegador. Grátis, sem cadastro.',
    open: 'Abrir o Kata', go: 'Abrir', modes: 'Os onze modos', alt: (n) => `Exemplo do modo ${n} do Kata`,
    m: {
      'grid-icons': ['Azulejo', 'Padrões com quadrados, círculos e triângulos numa grade. Dá pra editar célula por célula ou sortear.'],
      mosaic: ['Mosaico', 'Padrão seamless pra tela e impressão, em cm e dpi. Exporta como pattern swatch pro Illustrator.'],
      texture: ['Textura', 'Texturas de grão miúdo pra fundo ou sobreposição, sem emenda. Também aplica dither e halftone em foto, vídeo ou câmera.'],
      object: ['Objeto', 'Cubo mágico e outras formas em 3D com os seus padrões. Também abre modelo e scan. Exporta imagem, GIF e vídeo.'],
      gradient: ['Gradiente', 'Gradientes animados: mesh, vidro canelado, névoa, líquido e dither.'],
      illusion: ['Labirinto', 'Op art: cubos em perspectiva, túneis, espirais, moiré, caleidoscópio e labirintos.'],
      data: ['Dataviz', 'Gráficos a partir de CSV, Excel ou tabela colada. São 323 modelos, em 2D ou 3D, parados ou animados.'],
      type: ['Fontes', 'Lettering com formas numa grade, com animação. Aceita a sua fonte.'],
      sound: ['Som', 'Visualizador de áudio. Funciona com arquivo ou microfone.'],
      video: ['Espelho', 'Converte a câmera ou um vídeo em formas, em tempo real.'],
      studio: ['Studio', 'Editor de imagem e vídeo com camadas, máscaras e texto. Tem dither, tinta vazando, tricô, VHS, tubo de TV e distorção.'],
    },
    dit: ['O que é dither?', 'É uma técnica pra simular muitos tons com poucas cores, variando o tamanho ou a quantidade de pontos. De longe, os pontos se misturam e parecem um degradê. No Kata, os pontos podem ser formas.', 'Passe o mouse ou o dedo na imagem.', 'Dá pra testar com uma foto sua no <a href="/dither/">dither online</a>.'],
    ba: { h: 'Antes e depois', before: 'Antes', after: 'Depois', drag: 'Arraste pra comparar', v: [['Feltro', 'Cada tom vira uma trama de peças de lã, em faixas.'], ['VHS', 'Cor vazando, tracking falhando e relógio do aparelho.'], ['Tricô', 'Pontos com a cor da foto, no tamanho que você quiser.'], ['Holográfico', 'Faixas de cor que seguem o relevo da foto, com bloom.'], ['Serra', 'Linhas que sobem onde a foto é clara.']] },
    vid: { h: 'Cinco vídeos curtos', nav: 'Ver como faz', v: { azulejo: ['Azulejo', 'Monte um padrão'], foto: ['Studio', 'Aplique dither e distorção numa foto'], estampa: ['Mosaico', 'Faça um padrão e aplique no tecido'], letras: ['Fontes', 'Anime uma palavra'], labirinto: ['Labirinto', 'Exporte um vídeo em loop'] } },
    ask: 'Perguntas',
    more: {
      h: 'O que é o Kata', lead: 'O Kata é um gerador procedural de padrões, texturas, gráficos, letras e formas em 3D. Ele também desenha com som e tem um editor pra transformar suas fotos e vídeos com dither, distorção e tinta. É grátis e foi feito por Kenji Lambert, designer brasileiro.',
      name: 'Kata <span class="kana">“<span lang="ja">かた</span>”</span> é uma palavra que vem do japonês e tem diversos significados. O que usamos aqui são dois:',
      ja: [['Forma', 'É o desenho de uma coisa, o contorno que você vê. No Kata, são os quadrados, círculos e triângulos.'], ['Molde', 'É o modelo que se usa pra repetir. No Kata, suas formas viram um azulejo, e o azulejo vira estampa.']],
      steps: 'De uma forma a um dither',
      s: [['Uma forma', 'Círculo, triângulo, losango e outras.'], ['Um azulejo', 'Formas organizadas numa grade.'], ['Uma estampa', 'O azulejo repetido, sem emenda.'], ['Um dither', 'O tamanho das formas segue os tons da imagem.']],
      hint: 'Clique num quadrado pra trocar as formas.',
      keep: 'O que você cria é seu',
      k: [['Uso comercial', 'Liberado. Pode vender, imprimir e usar em trabalho de cliente, sem pagar e sem citar o Kata. Só confira se você tem direito de usar a foto, o vídeo, o som ou a fonte que trouxe.'], ['Sua galeria', 'Fica guardada neste navegador. Se quiser, entre numa conta e ela aparece em qualquer aparelho seu.'], ['Suas visitas', 'São contadas sem dizer quem você é. O Google Analytics só entra se você aceitar os cookies.']],
    },
    faq: [
      ['É grátis? Posso usar em trabalho pago?', 'Sim pros dois. Você cria e baixa sem pagar e sem cadastro, e o que você faz é seu. Não precisa citar o Kata.'],
      ['Preciso instalar alguma coisa?', 'Não. Ele roda no navegador do computador e do celular. Se preferir, tem um programa pra Windows e Mac nesta página.'],
      ['Minhas fotos vão pra algum servidor?', 'Só se você entrar numa conta e guardar a peça na galeria. Sem conta, suas fotos e o que você cria ficam no seu aparelho. O site só conta o uso, sem dizer quem é você.'],
      ['Em que formato eu baixo?', 'PNG em todos os modos. Alguns também baixam SVG, GIF ou vídeo, e o Studio baixa PDF pra gráfica.'],
    ],
    app: {
      nav: 'Baixar pra computador', h: 'O Kata no seu computador', lead: 'O mesmo Kata, em janela própria. Abre sem internet, salva projeto e usa a placa de vídeo pra fazer vídeo mais rápido. É grátis.',
      why: 'O Windows e o Mac avisam que não conhecem o Kata, porque ele não paga o selo deles. É só liberar uma vez.',
      win: ['Windows', 'Windows 10 ou 11, 140 MB', 'Baixar pra Windows', ['Abra o arquivo que baixou.', 'Se aparecer uma tela azul, clique em <b>Mais informações</b>.', 'Clique em <b>Executar assim mesmo</b>.']],
      mac: ['Mac', 'Pra saber o chip, abra o menu da maçã e clique em Sobre Este Mac.', ['Chip Apple', 'Chip Intel'], ['Abra o arquivo e arraste o Kata pra pasta <b>Aplicativos</b>.', 'Abra o Kata e feche o aviso que aparecer.', 'Em <b>Ajustes do Sistema</b>, entre em <b>Privacidade e Segurança</b> e clique em <b>Abrir Mesmo Assim</b>.']],
    },
    talk: 'Viu um bug ou tem uma sugestão?', talkSay: 'Manda pra mim. Escreva aqui ou direto no email:',
    f: { name: 'Nome', mail: 'Seu email', msg: 'Mensagem', go: 'Enviar', wait: 'Enviando', done: 'Mensagem enviada. Obrigado!', fail: 'Não deu pra enviar. Tente de novo ou mande pelo email.', empty: 'Escreva uma mensagem antes de enviar.', bad: 'Confira o endereço de email.' },
    bio: "Sou o Kenji Lambert, designer brasileiro. Trabalho com direção de arte, motion, 3D e ilustração.", newsH: 'O que mudou', news: [["2 de janeiro de 2027","Todo preset agora tem miniatura, em todas as abas. O mural da abertura ganhou gráfico, tricô, vinil, tinta e mais 18 desenhos animados, e a Galeria vazia abre com exemplos pra começar. No Studio, os efeitos ficaram em quatro grupos com as imagens logo embaixo, e as ferramentas abrem por grupo. No celular, a gaveta acompanha o dedo. Tinta vazando: a tinta entra no papel, mistura com a cor do lado e seca com marca de água, pó e pigmento. Está no Studio, com 16 impressões prontas, e nos Efeitos de todas as abas. Cada pronto de efeito agora leva direto pros ajustes dele."],["1 de janeiro de 2027","No Dataviz, cada gráfico abre com um exemplo de dados reais: cidades com mais galinha que gente, internações por queda da cama, países com mais ovelha que habitante. Nos mapas, tem exemplo do mundo e do Brasil. Cada efeito tem ajustes próprios, e a tela de tubo pode ficar reta. E a imagem aponta o maior e o menor valor, com nome e escala."],["31 de dezembro de 2026","No Dataviz, os prontos e os gráficos agora ficam agrupados pelo que se parece. A aba Editar tem os ajustes de cada gráfico e leva direto pra câmera, luz e ícones. Layout ganhou 9 capas com tamanho e espaço ajustáveis, a escolha de cada painel e quais valores ficam ligados."],["31 de dezembro de 2026","O Azulejo ganhou 17 composições, presets redesenhados, contorno sem linha dobrada e ajuste direto em cada forma. Toda aba exporta em JSON."],["31 de dezembro de 2026","O Dataviz passou de 300 gráficos e ganhou a etapa Montar: some mostradores, radares e outros gráficos numa peça só, arrastando cada um. O Studio tem mais de 70 efeitos novos e os mesmos acabamentos de luz e papel do Dataviz. Em Fontes dá pra montar uma letra só, com as formas do Kata, degradê e pixel, e o tamanho agora é em px. O menu do Kata fica no canto, com abrir, salvar e exportar."],["29 de dezembro de 2026","O Kata agora também fala japonês, no gerador e em todas as páginas. A Câmera virou um modo só dela: todos os efeitos rodam ao vivo, em cima do que ela vê, e VHS e TV de tubo ficam animados. O Objeto abre scan 3D: escaneie um lugar com o celular, no Polycam ou parecido, e ele vira pontos, blocos, ladrilhos ou dither nas suas cores. No Chrome do Android dá pra escanear direto pelo Kata, ainda em teste. A aba Dados agora se chama Dataviz e tem 107 desenhos. Chegaram peças de luz, vidro e partículas em que cada ponto é um dado, mapas que esticam conforme o número, capas de revista e 36 visuais prontos pra usar com a sua tabela. Dá pra salvar em PDF pra imprimir, PSD em camadas, modelo 3D, página que mostra o valor no mouse e a tabela já arrumada. O Studio ganhou 22 efeitos: Nuvem de pontos, Fatias de luz, Tijolo de vidro, Vidro quebrado, Chuva no vidro, Ferrofluido, Nanquim, Carvão, Neve, Fogo e mais. Cada forma da lista agora tem tamanho, giro e esticada só dela. O grid elástico, que abre e fecha em movimento, entrou em todas as abas. E chegaram sete temas de cor e acabamentos de tecido, papel vivo, gel e computador antigo."],["28 de dezembro de 2026","Aba nova: Dados. Cole uma tabela, até com milhares de linhas, e escolha entre 75 desenhos. Dá pra mudar cor, símbolo, tamanho, giro e texto, ver em 3D e ligar painéis de apoio com os números que importam. Oito abas ganharam acabamento de luz (halation, glow, aberração cromática, vidro) e de papel (riso, carimbo, giz, aquarela, tricô). No Studio, Um estilo por frame troca o efeito a cada frame do vídeo e junta tudo com o mesmo acabamento. Também chegaram Blob tracking e Camuflagem. O Gradiente ganhou Mesh, com pontos de cor que você arrasta na imagem, e pode ficar liso, sem formas. O Studio agora abre simples, com oito efeitos prontos, e o botão Avançado mostra o resto. Os painéis mudam de tamanho e de lugar. Dá pra salvar o projeto com as fotos dentro. Imagem de até 8192 px, SVG da Textura com metade do peso e vídeo sem fundo pro After em Fontes e Objeto. Mosaico em centímetros e dpi, com a estampa em tecido, papel e parede. No Studio, nós do tipo Blender, pacote de formas e cores tiradas da foto. Material com relevo pra levar pro 3D. Em Objeto, seis figuras impossíveis, do triângulo de Penrose à escada sem fim. Cinco vídeos curtos mostram como usar. E tem um plugin que abre o Kata dentro do Figma, que ainda não está na Community."],["27 de dezembro de 2026","Kata pra baixar no Windows e no Mac. Sliders mais longos, 29 efeitos novos no Studio e a fita VHS com 61 controles."],["26 de dezembro de 2026","PSD com camadas, estampa que repete, paleta do Coolors e vidro com luz."]], sum: 'Código pra conferir o arquivo (SHA-256)',
    by: 'Feito por Kenji Lambert', mail: 'Mandar sugestão ou crítica', subject: 'Kata: sugestão',
  },
  en: {
    path: '/en/', html: 'en', locale: 'en_US', 
    title: 'Kata: free pattern generator, dither tool and art maker',
    desc: 'Free procedural generator of textures, patterns and dithering, with an editor to distort photos and video. No sign-up. Made by a Brazilian designer.',
    open: 'Open Kata', go: 'Open', modes: 'The eleven modes', alt: (n) => `Example from Kata’s ${n} mode`,
    m: {
      'grid-icons': ['Tile', 'Patterns from squares, circles and triangles on a grid. Edit cell by cell or randomize.'],
      mosaic: ['Mosaic', 'Seamless patterns for screen and print, in cm and dpi. Exports as an Illustrator pattern swatch.'],
      texture: ['Texture', 'Fine-grain, seamless textures for backgrounds and overlays. Also applies dither and halftone to photos, video or camera.'],
      object: ['Object', 'A 3D puzzle cube and other shapes with your patterns. Also opens models and scans. Exports image, GIF and video.'],
      gradient: ['Gradient', 'Animated gradients: mesh, fluted glass, mist, liquid and dither.'],
      illusion: ['Maze', 'Op art: cubes in perspective, tunnels, spirals, moiré, kaleidoscopes and mazes.'],
      data: ['Dataviz', 'Charts from CSV, Excel or a pasted table. 323 templates, 2D or 3D, still or animated.'],
      type: ['Type', 'Lettering made of shapes on a grid, with animation. Works with your own font.'],
      sound: ['Sound', 'Audio visualizer. Works with a file or the mic.'],
      video: ['Mirror', 'Converts your camera or a video into shapes in real time.'],
      studio: ['Studio', 'Image and video editor with layers, masks and text. Includes dither, ink bleed, knit, VHS, CRT and distortion.'],
    },
    dit: ['What is dithering?', 'It’s a technique that simulates many tones with few colors, by changing the size or number of dots. From a distance the dots blend and look like a gradient. In Kata, the dots can be shapes.', 'Move your mouse or finger over the image.', 'Try it with your own photo in the <a href="/en/dither/">online dither tool</a>.'],
    ba: { h: 'Before and after', before: 'Before', after: 'After', drag: 'Drag to compare', v: [['Felt', 'Each tone becomes a weave of wool pieces, in bands.'], ['VHS', 'Bleeding color, tracking errors and the deck’s clock.'], ['Knit', 'Stitches in the photo’s colors, at any size.'], ['Holographic foil', 'Color bands that follow the photo’s relief, with bloom.'], ['Ridges', 'Lines that rise where the photo is bright.']] },
    vid: { h: 'Five short videos', nav: 'Watch how it works', v: { azulejo: ['Tile', 'Build a pattern'], foto: ['Studio', 'Dither and distort a photo'], estampa: ['Mosaic', 'Make a pattern and apply it to fabric'], letras: ['Type', 'Animate a word'], labirinto: ['Maze', 'Export a looping video'] } },
    ask: 'Questions',
    more: {
      h: 'What is Kata', lead: 'Kata is a procedural generator of patterns, textures, charts, lettering and 3D shapes. It also draws from sound, and has an editor that transforms your photos and videos with dithering, distortion and ink. It’s free and made by Kenji Lambert, a Brazilian designer.',
      name: 'Kata <span class="kana">“<span lang="ja">かた</span>”</span> is a word that comes from Japanese and has many meanings. Here we use two:',
      ja: [['Shape', 'It’s the outline of a thing, the form you see. In Kata, that’s the squares, circles and triangles.'], ['Mold', 'It’s the model you use to repeat something. In Kata, your shapes become a tile, and the tile becomes a pattern.']],
      steps: 'From one shape to a dither',
      s: [['A shape', 'Circle, triangle, diamond and more.'], ['A tile', 'Shapes arranged on a grid.'], ['A pattern', 'The tile repeated, with no visible seam.'], ['A dither', 'Shape size follows the tones of the image.']],
      hint: 'Click a square to change the shapes.',
      keep: 'What you make is yours',
      k: [['Commercial use', 'Allowed. Sell it, print it and use it in client work, without paying or crediting Kata. Just make sure you have the rights to any photo, video, sound or font you bring in.'], ['Your gallery', 'It’s saved in this browser. Sign in if you want it on every device you use.'], ['Your visits', 'They’re counted without knowing who you are. Google Analytics only loads if you accept cookies.']],
    },
    faq: [
      ['Is it free? Can I use it in paid work?', 'Yes to both. You make and download files without paying or signing up, and what you make is yours. No credit needed.'],
      ['Do I need to install anything?', 'No. It runs in your browser, on a computer or a phone. If you prefer, there’s an app for Windows and Mac on this page.'],
      ['Are my photos uploaded to a server?', 'Only if you sign in and save the piece to your gallery. Without an account, your photos and your art stay on your device. The site only counts usage, without knowing who you are.'],
      ['Which formats can I download?', 'PNG in every mode. Some modes also export SVG, GIF or video, and Studio exports PDF for print.'],
    ],
    app: {
      nav: 'Download for your computer', h: 'Kata on your computer', lead: 'The same Kata in its own window. It opens offline, saves projects and uses your graphics card to make videos faster. It’s free.',
      why: 'Windows and Mac warn you that they don’t know Kata, because it doesn’t pay for their seal. You only have to allow it once.',
      win: ['Windows', 'Windows 10 or 11, 140 MB', 'Download for Windows', ['Open the file you downloaded.', 'If a blue screen shows up, click <b>More info</b>.', 'Click <b>Run anyway</b>.']],
      mac: ['Mac', 'To check your chip, open the Apple menu and click About This Mac.', ['Apple chip', 'Intel chip'], ['Open the file and drag Kata to the <b>Applications</b> folder.', 'Open Kata and close the warning.', 'In <b>System Settings</b>, go to <b>Privacy & Security</b> and click <b>Open Anyway</b>.']],
    },
    talk: 'Found a bug or have a suggestion?', talkSay: 'Tell me. Write here or email me directly:',
    f: { name: 'Name', mail: 'Your email', msg: 'Message', go: 'Send', wait: 'Sending', done: 'Message sent. Thank you!', fail: 'It didn’t send. Try again or use the email.', empty: 'Write a message before sending.', bad: 'Check the email address.' },
    bio: "I’m Kenji Lambert, a Brazilian designer. I work with art direction, motion, 3D and illustration.", newsH: 'What’s new', news: [["January 2, 2027","Every preset now has a thumbnail, in every tab. The opening wall gained charts, knitting, vinyl, ink and 18 more animated drawings, and an empty Gallery now opens with examples to start from. In Studio, effects sit in four groups with the pictures right below, and tools open by group. On phones, the drawer follows your finger. Ink bleed: ink soaks into the paper, mixes with the color next to it and dries with water marks, powder and pigment. It is in Studio, with 16 ready prints, and under Effects in every tab. Each ready-made effect now takes you straight to its settings."],["January 1, 2027","In Dataviz, each chart opens with an example made of real data: towns with more hens than people, hospital stays from falling out of bed, countries with more sheep than residents. Maps have examples for the world and for Brazil. Each effect has its own controls, and the CRT screen can be flat. The image also points to the highest and lowest values, with names and a scale."],["December 31, 2026","In Dataviz, ready looks and charts are now grouped by how they look. The Edit tab has each chart’s settings and links straight to camera, light and icons. Layout has 9 covers with adjustable size and spacing, a picker for every panel, and control over which values are linked."],["December 31, 2026","Tile has 17 layouts, redrawn presets, outlines with no doubled lines and direct controls on every shape. Every tab exports to JSON."],["December 31, 2026","Dataviz now has over 300 charts and a Build step: add dials, radars and other charts to one piece and drag each one into place. Studio has more than 70 new effects and the same light and paper finishes as Dataviz. In Type you can build a single letter with Kata shapes, gradients and pixels, and size is now in px. The Kata menu sits in the corner, with open, save and export."],["December 29, 2026","Kata now speaks Japanese too, in the app and on every page. Camera is now its own mode: every effect runs live on what the camera sees, and VHS and CRT are animated. Object opens 3D scans: scan a place with your phone, using Polycam or a similar app, and it turns into points, voxels, tiles or dither in your colors. In Chrome on Android you can scan right inside Kata, still in testing. The Data tab is now called Dataviz and has 107 designs. There are pieces made of light, glass and particles where every dot is one value, maps that stretch with the numbers, magazine covers and 36 ready looks to use with your own table. You can save a PDF for print, a layered PSD, a 3D model, a page that shows each value on hover and the cleaned-up table. Studio got 22 effects: Point cloud, Light slices, Glass bricks, Broken glass, Rain on glass, Ferrofluid, Ink wash, Charcoal, Snow, Fire and more. Each shape in the list now has its own size, rotation and stretch. The elastic grid, which opens and closes as it moves, is in every tab. And there are seven new color themes, plus fabric, living paper, gel and old computer finishes."],["December 28, 2026","New tab: Data. Paste a table, even with thousands of rows, and pick from 75 designs. You can change color, symbol, size, rotation and text, see it in 3D and turn on side panels with the numbers that matter. Eight tabs got light finishes (halation, glow, chromatic aberration, glass) and paper finishes (riso, stamp, chalk, watercolor, knit). In Studio, One style per frame changes the effect on every frame of your video and ties it all together with one finish. Blob tracking and Camouflage are new too. Gradient got Mesh, with color points you drag on the image, and it can go smooth, with no shapes. Studio now opens simple, with eight ready effects, and the Advanced button shows the rest. Panels can be resized and moved. You can save a project with the photos inside. Images up to 8192 px, Texture SVGs at half the weight and transparent video for After Effects in Type and Object. Mosaic in centimeters and dpi, with your pattern on fabric, paper and a wall. In Studio, Blender-style nodes, shape packs and colors taken from a photo. Relief materials for 3D. In Object, six impossible figures, from the Penrose triangle to the endless staircase. Five short videos show how to use it. And there’s a plugin that opens Kata inside Figma, not in the Community yet."],["December 27, 2026","Kata to download on Windows and Mac. Longer sliders, 29 new Studio effects and a VHS tape with 61 controls."],["December 26, 2026","Layered PSD, repeating patterns, Coolors palettes and glass with light."]], sum: 'Code to check the file (SHA-256)',
    by: 'Made by Kenji Lambert', mail: 'Send a suggestion', subject: 'Kata: suggestion',
  },
};
// o que fica guardado: a mesma coisa que o servidor faz, em texto simples
const P = {
  pt: {
    path: '/privacidade/', h: 'Privacidade', title: 'Privacidade no Kata', desc: 'O que o Kata guarda, onde fica e como apagar.', lead: 'O Kata guarda o mínimo. Aqui está tudo, sem letra miúda.',
    rows: [
      ['Sem conta', 'O que você cria e as fotos que usa ficam só no seu navegador.'],
      ['Com conta', 'Fica guardado o nome que você escolheu e um número pra cada forma de entrar. Entrando com Google, seu primeiro nome vem de lá. Foto de perfil e senha não são pedidas.'],
      ['Entrar com email', 'O Resend, serviço de envio, recebe seu email pra entregar o código e registra o envio. No Kata o email não fica: fica só um número feito dele, pra reconhecer você na volta. Pra barrar robô, seu endereço de internet vira um número embaralhado, apagado depois de um dia.'],
      ['Digital, rosto e PIN', 'Não saem do seu aparelho. O Kata só recebe uma chave pública, que sozinha não abre nada.'],
      ['Suas peças', 'Com conta, as peças da galeria e as fotos usadas nelas ficam em servidores da Cloudflare, até 60 MB. No Kata, só a sua conta abre elas.'],
      ['Cookies', 'Um cookie lembra que você entrou, e só existe se você entrar. Os do Google Analytics só entram se você aceitar.'],
      ['Visitas', 'Contam quais modos e efeitos são usados, por quanto tempo e o que deu erro, sem dizer quem é você.'],
      ['Mensagens', 'O nome, o email e o texto do formulário de contato ficam guardados pra eu poder responder.'],
    ],
    del: ['Apagar tudo', 'Abra o Kata, entre em Conta e aperte Apagar minha conta. A conta, as peças e as fotos saem do servidor na hora, e as cópias de segurança automáticas somem em até 30 dias. O que está no seu aparelho continua com você.', 'Não consegue entrar? Escreva pra mim:'],
    when: 'Vale desde 24 de dezembro de 2026. Quem responde pelo Kata é Kenji Lambert.',
  },
  en: {
    path: '/en/privacy/', h: 'Privacy', title: 'Privacy on Kata', desc: 'What Kata stores, where it lives and how to delete it.', lead: 'Kata stores as little as it can. Here is all of it, no fine print.',
    rows: [
      ['Without an account', 'What you make and the photos you use stay in your browser.'],
      ['With an account', 'Kata keeps the name you picked and one number for each way you sign in. With Google, your first name comes from them. It doesn’t ask for a profile picture or password.'],
      ['Signing in with email', 'Resend, the sending service, gets your email to deliver the code and logs the delivery. Kata doesn’t keep the email, only a number made from it, to recognise you next time. To stop bots, your internet address becomes a scrambled number, deleted after a day.'],
      ['Fingerprint, face and PIN', 'They never leave your device. Kata only gets a public key, which opens nothing on its own.'],
      ['Your pieces', 'With an account, the pieces in your gallery and the photos in them are kept on Cloudflare servers, up to 60 MB. On Kata, only your account can open them.'],
      ['Cookies', 'One cookie remembers you signed in, and it only exists if you do. Google Analytics cookies only load if you accept them.'],
      ['Visits', 'They count which modes and effects get used, for how long and what broke, without saying who you are.'],
      ['Messages', 'The name, email and text from the contact form are kept so I can reply.'],
    ],
    del: ['Delete everything', 'Open Kata, go to Account and press Delete my account. The account, pieces and photos leave the server right away, and automatic backups are gone within 30 days. What’s on your device stays with you.', 'Can’t sign in? Write to me:'],
    when: 'In effect since December 24, 2026. Kenji Lambert is responsible for Kata.',
  },
};
const SUMS = JSON.parse(fs.readFileSync(new URL('./instaladores.json', import.meta.url)));
// as três línguas: todo texto (T, P, TRY, assuntos) tem uma versão de cada
const LANGS = { pt: ['Português', 'pt-BR'], en: ['English', 'en'], ja: ['日本語', 'ja'] };
const key = (t) => (LANGS[t.html] ? t.html : 'pt');
T.ja = JP.ABOUT;
P.ja = JP.PRIVACY;
for (const x of TOPICS) x.ja = JP.TOPICS[x.kind];
/** Os links pras outras línguas da mesma página. `at`: { pt, en, ja } com os endereços. */
const tongues = (at, lang) => Object.entries(LANGS).filter(([l]) => l !== lang).map(([l, [name, code]]) => `<a class="lang" href="${at[l]}" hreflang="${code}" lang="${code}">${name}</a>`).join('');
const paths = (o) => ({ pt: o.pt.path, en: o.en.path, ja: o.ja.path });
const alts = (at) => Object.entries(LANGS).map(([l, [, code]]) => `<xhtml:link rel="alternate" hreflang="${code}" href="${SITE}${at[l]}"/>`).join('');
const MAIL = (t) => `mailto:kenjilambert@gmail.com?subject=${encodeURIComponent(t.subject)}`;
const COOKIES = `.cookie-card{position:fixed;right:24px;bottom:24px;left:24px;z-index:9;display:flex;align-items:center;gap:24px;max-width:760px;margin-left:auto;padding:16px 16px 16px 20px;border-radius:16px;background:#f1eec0;color:#0a0a0a;box-shadow:0 0 0 4px #0a0a0a;font-size:15px;line-height:1.4}
.cookie-card p{flex:1}.cookie-card div{display:flex;gap:8px}
.guide-btn{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:none;box-shadow:inset 0 0 0 1px #0a0a0a;color:#0a0a0a;font:inherit;font-weight:700;white-space:nowrap;cursor:pointer}
.guide-btn.is-yes{background:#3aa1d8;box-shadow:none}
@media(max-width:767px){.cookie-card{flex-direction:column;align-items:stretch;gap:14px;right:12px;bottom:12px;left:12px}.cookie-card div{display:grid;grid-template-columns:1fr 1fr}}`;
const CSS = `
@font-face{font-family:'Space Grotesk';src:url(/fonts/space-grotesk-latin.woff2) format('woff2');font-weight:300 700;font-display:swap}
*{box-sizing:border-box;margin:0}
html{background:#0a0a0a;scrollbar-width:thin;scrollbar-color:#f1eec0 #0a0a0a}
body{background:#0a0a0a;color:#f1eec0;font:500 18px/1.45 'Space Grotesk',system-ui,sans-serif}
a{color:inherit}
a:focus-visible{outline:3px solid #3aa1d8;outline-offset:3px}
.mural{display:block;width:100%}
.wrap{position:relative;container-type:inline-size;overflow:clip}
h1{font-size:20.4cqw;font-weight:700;line-height:1;letter-spacing:-.05em;margin-top:-.1em}
.end{aspect-ratio:8}
.btn{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:10px;background:#0a0a0a;color:#f1eec0;font-weight:700;text-decoration:none}
.btn:hover{background:#f1eec0;color:#0a0a0a}
.lang{display:inline-flex;align-items:center;min-height:44px;font-weight:700;text-underline-offset:4px}
h2{padding:min(5.2vw,75px) 2.4vw;font-size:clamp(36px,6vw,96px);line-height:.95;letter-spacing:-.04em}
.modes{display:grid;grid-template-columns:1fr 1fr;padding:0;list-style:none}
.modes li{position:relative;display:grid;grid-template-columns:1fr 1fr}
.modes li:last-child:nth-child(odd){grid-column:1/-1}.modes li:last-child:nth-child(odd) img,.modes li:last-child:nth-child(odd) .txt{aspect-ratio:2}.modes img{display:block;width:calc(100% + 1px);height:calc(100% + 1px);aspect-ratio:1;object-fit:cover}
.txt,.faq section,.play>div,.talk>div,.write{box-shadow:0 0 0 1px var(--c)}
.txt{aspect-ratio:1;display:flex;flex-direction:column;align-items:flex-start;padding:1.8vw;background:var(--c);color:#0a0a0a}
.txt h3{font-size:clamp(24px,2.7vw,48px);line-height:1;letter-spacing:-.03em}
.txt p{margin-top:.7em;font-size:clamp(15px,1.25vw,21px);line-height:1.35;text-wrap:pretty}
.txt a{display:inline-flex;align-items:center;min-height:44px;margin-top:auto;font-weight:700;text-underline-offset:4px}
.modes li:nth-child(4n+3) .txt,.modes li:nth-child(4n+4) .txt{order:-1}
.txt a::after{content:'';position:absolute;inset:0}
.txt a:focus-visible{outline:0}.txt a:focus-visible::after{outline:4px solid #f1eec0;outline-offset:-8px}
.modes li:hover .txt{background:#0a0a0a;color:var(--c)}
.play{display:grid;grid-template-columns:1fr 1fr}
.play>div{display:flex;flex-direction:column;align-items:flex-start;gap:20px;min-height:44cqw;padding:min(6vw,80px) 2.4vw;--c:#f1eec0;background:var(--c);color:#0a0a0a}
.play h2{padding:0}
.play p{max-width:44ch;font-size:clamp(18px,1.5vw,24px)}
.play a{color:inherit;font-weight:700;text-underline-offset:4px}.play p+p{margin-top:auto;font-weight:700}
.play canvas{display:block;width:100%;height:100%;min-height:0;touch-action:pan-y;cursor:crosshair}
.faq{display:grid;grid-template-columns:repeat(4,1fr)}
.faq section{display:flex;flex-direction:column;justify-content:space-between;gap:24px;min-height:25cqw;padding:2.4vw;background:var(--c);color:#0a0a0a}
.faq h3{font-size:clamp(24px,2.4vw,44px);line-height:1.02;letter-spacing:-.03em;text-wrap:balance}
.faq p{font-size:clamp(16px,1.25vw,21px);line-height:1.35}
.app{display:grid;grid-template-columns:1fr 1fr;background:#ea4530;color:#0a0a0a;scroll-margin-top:0}
.app-t{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;align-items:end;gap:20px;padding:4cqw 2.4cqw}
.app-t h2{padding:0}
.app-t p,.app-why{max-width:46ch;font-size:clamp(18px,1.6cqw,28px);line-height:1.3}
.app>div[style]{display:flex;flex-direction:column;align-items:flex-start;gap:20px;padding:3cqw 2.4cqw 4cqw;background:var(--c);box-shadow:0 0 0 1px var(--c)}
.app h3{font-size:clamp(44px,8cqw,150px);line-height:.95;letter-spacing:-.05em}
.app nav{display:flex;flex-wrap:wrap;gap:8px}
.app ol{display:grid;gap:14px;margin:auto 0 0;padding:1cqw 0 0;list-style:none;counter-reset:n;font-size:clamp(17px,1.35cqw,23px);line-height:1.3}
.app li{display:grid;grid-template-columns:36px 1fr;gap:14px;align-items:start;counter-increment:n}
.app li::before{content:counter(n);display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#0a0a0a;color:var(--c);font-weight:700}
.app li>span{padding-top:max(0px,calc((36px - 1.3em)/2))}
.app-why{grid-column:1/-1;padding:2.4cqw;max-width:none}.app-why p{max-width:46ch;margin:0}.app-why details{margin-top:20px;font-size:16px}.app-why summary{cursor:pointer;min-height:32px}.sums{display:grid;gap:12px;margin-top:12px}.app-why .sums p{max-width:none;font-size:16px}.app-why code{overflow-wrap:anywhere;font-size:14px}.keep .day{font-size:clamp(22px,2.2vw,38px)}.talk .bio{margin-top:auto;max-width:40ch;font-size:18px;line-height:1.35}
.talk{display:grid;grid-template-columns:1fr 1fr}
.talk>div{display:flex;flex-direction:column;align-items:flex-start;gap:24px;padding:min(6vw,72px) 2.4vw;--c:#3aa1d8;background:var(--c);color:#0a0a0a}
.talk h2{padding:0;font-size:clamp(34px,4.6vw,80px);text-wrap:balance}
.talk p{font-size:20px}
.bug-home{width:136px;aspect-ratio:1;margin:auto 0}
.bug{position:absolute;top:0;left:0;z-index:5;width:136px;height:136px;pointer-events:none;will-change:transform}
.intro{display:grid;grid-template-columns:1fr 1fr;background:#ea4530;color:#0a0a0a}
.intro>div{display:flex;flex-direction:column;align-items:flex-start;padding:2.4cqw}
.intro .mural{aspect-ratio:1}
.intro h1{margin:0 0 32px;font-size:11cqw;line-height:1.02;text-wrap:balance}
.intro p{max-width:30ch;margin:auto 0 24px;font-size:clamp(20px,2cqw,40px);line-height:1.15;letter-spacing:-.02em}
.intro nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px}.intro nav a{white-space:nowrap}.tongues{display:flex;gap:20px}
.kana{white-space:nowrap}.kana [lang]{font-family:"Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP",Meiryo,sans-serif;font-weight:700;letter-spacing:-.02em}.word{padding:6cqw 2.4cqw;background:#0a0a0a;font-size:clamp(34px,5.6cqw,116px);font-weight:700;line-height:1.02;letter-spacing:-.04em;text-wrap:balance}
.ja{display:grid;grid-template-columns:1fr 1fr;margin:0}
.ja>div{display:grid;align-content:start;gap:4cqw;padding:4cqw 2.4cqw 3cqw;color:#0a0a0a;background:var(--c);box-shadow:0 0 0 1px var(--c)}
.ja svg{display:block;width:min(100%,34cqw);margin:0 auto;overflow:visible}
.ja h3{margin:0;padding:0;font-size:clamp(36px,6cqw,120px);font-weight:700;line-height:1;letter-spacing:-.04em}
.ja p{padding:0;margin:12px 0 0;max-width:36ch;font-size:clamp(18px,1.6cqw,28px);line-height:1.35;text-wrap:pretty}
.path{padding-bottom:4cqw;background:#ea4530;color:#0a0a0a}
#apagar h2{padding-bottom:28px}
.steps{display:grid;grid-template-columns:repeat(4,1fr);padding:0;list-style:none}
.steps canvas{display:block;width:100%;aspect-ratio:1;cursor:pointer}
.steps h3{padding:20px 2.4cqw 0;font-size:clamp(24px,2.4vw,44px);line-height:1.02;letter-spacing:-.03em}
.steps p{padding:10px 2.4cqw 0;font-size:clamp(16px,1.25vw,21px);line-height:1.35;text-wrap:pretty}
.hint{padding:28px 2.4cqw 0;font-weight:700}
.keep div{display:grid;grid-template-columns:1fr 1fr;gap:12px 24px;padding:24px 2.4cqw;border-top:1px solid #f1eec0}
.keep dt{font-size:clamp(28px,3.4vw,60px);font-weight:700;line-height:1;letter-spacing:-.03em}
.keep dd{margin:0;max-width:44ch;font-size:clamp(17px,1.5vw,24px);line-height:1.35}
.talk .mail{font-size:clamp(20px,2.1vw,36px);font-weight:700;letter-spacing:-.02em;text-underline-offset:6px;overflow-wrap:anywhere}
.write{display:grid;gap:18px;align-content:start;padding:min(6vw,72px) 2.4vw;--c:#f1eec0;background:var(--c);color:#0a0a0a}
.write[hidden]{display:none}
.write label{display:grid;gap:6px;font-size:16px;font-weight:700}
.write :is(input,textarea){width:100%;min-height:52px;padding:13px 14px;border:2px solid #0a0a0a;border-radius:10px;background:none;color:#0a0a0a;font:inherit;font-size:17px;line-height:1.35}
.write textarea{min-height:150px;resize:vertical}
.write :is(input,textarea,button):focus-visible{outline:3px solid #3aa1d8;outline-offset:2px}
.write .trap{position:absolute;left:-9999px}
.send{display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px}
.send button{border:0;font:inherit;font-weight:700;cursor:pointer}
.send button:hover{background:#ea4530;color:#0a0a0a}
.send button:disabled{opacity:.5}
.note{flex:1;min-width:200px;font-size:16px;font-weight:700}
footer{display:flex;flex-wrap:wrap;gap:4px 28px;padding:20px 2.4vw 28px;border-top:1px solid #33332b;font-size:16px}
footer a{display:inline-flex;align-items:center;min-height:44px;text-underline-offset:4px}
${COOKIES}
.faq section:nth-child(4){--c:#ea4530!important}
@media(max-width:1100px){.faq{grid-template-columns:1fr 1fr}.faq section{min-height:30cqw}}
@media(min-width:768px) and (max-width:1100px){.faq section:nth-child(3){--c:#f1eec0!important}.faq section:nth-child(4){--c:#3aa1d8!important}}
@media(max-width:767px){
.modes{grid-template-columns:1fr}.txt{aspect-ratio:auto;padding:16px}.txt p{font-size:15px}
.modes img,.modes li:last-child:nth-child(odd) img,.modes li:last-child:nth-child(odd) .txt{aspect-ratio:auto}.modes img{min-height:50vw}
.modes li .txt,.modes li:nth-child(4n+3) .txt,.modes li:nth-child(4n+4) .txt{order:0}.modes li:nth-child(even) .txt{order:-1}
h2{padding:44px 20px}.play,.talk{grid-template-columns:1fr}.play>div,.talk>div,.write{padding:40px 20px}.play canvas{height:100cqw}
.faq{grid-template-columns:1fr}.faq section{min-height:0;padding:20px}.faq h3{font-size:28px}
footer{padding:16px 20px 24px}}
@media(max-width:767px){.bug-home,.bug{width:108px}.bug{height:108px}
.intro{grid-template-columns:1fr}.intro>div{padding:20px}.intro h1{font-size:23cqw}.intro p{margin:32px 0 24px;font-size:22px}
.word{padding:56px 20px}.ja{grid-template-columns:1fr}.ja>div{gap:28px;padding:36px 20px}.ja svg{width:62cqw}.path{padding-bottom:40px}.steps{grid-template-columns:1fr 1fr;row-gap:32px}.steps h3{padding:14px 16px 0}.steps p{padding:6px 16px 0}.hint{padding:28px 20px 0}
.keep div{grid-template-columns:1fr;padding:20px}
.app,.app-t{grid-template-columns:1fr}.app-t{padding:48px 20px 32px}.app>div[style]{gap:16px;padding:32px 20px 40px}.app nav{width:100%}.app .btn{flex:1;justify-content:center;white-space:nowrap}.app ol{padding-top:16px}.app-why{padding:24px 20px 32px}}
.try{display:grid;grid-template-columns:1fr 1fr;background:var(--c);color:#0a0a0a}
.try>canvas{display:block;width:100%;height:100%;min-height:50cqw;contain:size;background:#0a0a0a}
.try[data-tool=tile]>canvas{cursor:pointer}
.try>div{display:flex;flex-direction:column;justify-content:center;gap:22px;min-width:0;padding:min(4vw,56px) 2.4cqw}
.try h2{padding:0 0 6px;font-size:clamp(34px,4.6vw,80px);text-wrap:balance}
.try p{max-width:52ch;font-size:17px;line-height:1.4}
.try a{color:inherit;font-weight:700;text-underline-offset:4px}
.try .note{flex:none;min-width:0}.try .note:empty{display:none}
.try fieldset{min-width:0;margin:0;padding:0;border:0}
.try legend,.sl span{padding:0;font-size:17px;font-weight:700}
.try fieldset>div{display:flex;gap:8px;margin-top:8px}
.sl{display:grid;gap:2px}
.sl input{appearance:none;width:100%;height:44px;margin:0;background:linear-gradient(#0a0a0a,#0a0a0a) center/100% 4px no-repeat;cursor:grab;touch-action:pan-y}
.sl input::-webkit-slider-thumb{appearance:none;width:26px;height:26px;border:0;border-radius:50%;background:#0a0a0a}
.sl input::-moz-range-thumb{width:26px;height:26px;border:0;border-radius:50%;background:#0a0a0a}
.wd{display:grid;gap:8px}.wd span{font-size:17px;font-weight:700}.wd input{width:100%;min-height:56px;padding:0 16px;border:2px solid #0a0a0a;border-radius:10px;background:none;color:#0a0a0a;font:inherit;font-size:26px;font-weight:700}.wd input:focus-visible{outline:3px solid #f1eec0;outline-offset:3px}
.seg label{position:relative;flex:1}
.seg input,.ink input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.seg span{display:grid;place-items:center;min-height:48px;border:2px solid #0a0a0a;border-radius:10px;font-size:17px;font-weight:700}
.seg :checked+span{background:#0a0a0a;color:#f1eec0}
.ink label{position:relative;flex:1;height:48px;border:2px solid #0a0a0a;border-radius:10px;background:var(--i)}
.ink label:has(:checked){box-shadow:0 0 0 3px var(--c),0 0 0 6px #0a0a0a}
.try :is(.seg input:focus-visible+span,.ink label:has(:focus-visible),.sl input:focus-visible,.btn:focus-visible){outline:3px solid #f1eec0;outline-offset:3px}
.do{display:flex;flex-wrap:wrap;gap:8px}.do .btn{flex:1;justify-content:center;border:0;font:inherit;font-weight:700;white-space:nowrap;cursor:pointer}
@media(max-width:767px){.try{grid-template-columns:1fr}.try>canvas{height:100cqw}.try>div{padding:32px 20px 40px}}
.how{display:grid;grid-template-columns:1fr 1fr;background:#f1eec0;color:#0a0a0a}
.how h2{padding:4cqw 2.4cqw;text-wrap:balance}
.how ol{display:grid;gap:clamp(20px,2.4cqw,40px);align-content:center;margin:0;padding:4cqw 2.4cqw;list-style:none;counter-reset:n;font-size:clamp(20px,2cqw,34px);line-height:1.25;letter-spacing:-.01em}
.how li{display:grid;grid-template-columns:1.6em 1fr;gap:.7em;counter-increment:n}
.how li::before{content:counter(n);display:grid;place-items:center;width:1.6em;height:1.6em;border-radius:50%;background:#0a0a0a;color:#f1eec0;font-weight:700}
.how li>span{padding-top:.175em;text-wrap:pretty}
.topic .intro h1{font-size:clamp(44px,7.4cqw,150px);line-height:.98;letter-spacing:-.045em}
@media(max-width:767px){.how{grid-template-columns:1fr}.how h2{padding:48px 20px 8px}.how ol{padding:20px 20px 48px}.topic .intro h1{font-size:15cqw}}
.films>div{display:grid;grid-template-columns:3fr 1fr;background:#0a0a0a}
.films video{display:block;width:100%;height:auto;aspect-ratio:16/9;background:#0a0a0a}
.films video:focus-visible{outline:4px solid #f1eec0;outline-offset:-4px}
.films ul{display:grid;grid-auto-rows:1fr;margin:0;padding:0;list-style:none}
.films a{display:flex;flex-direction:column;justify-content:space-between;gap:6px;height:100%;padding:1.1cqw 1.4cqw;background:var(--c);color:#0a0a0a;text-decoration:none}
.films b{font-size:clamp(22px,2.4cqw,46px);line-height:1;letter-spacing:-.03em}
.films span{font-size:clamp(14px,1.15cqw,21px);line-height:1.25;text-wrap:balance}
.films :is(a:hover,a[aria-current]){background:#0a0a0a;color:var(--c)}
.films a:focus-visible{outline:4px solid #f1eec0;outline-offset:-6px}
@media(max-width:1100px){.films>div{grid-template-columns:1fr}.films a{flex-direction:row;align-items:baseline;justify-content:flex-start;gap:16px;min-height:60px;padding:16px 2.4cqw}.films b{flex:none;width:6em;font-size:24px}.films span{font-size:17px}}
@media(max-width:767px){.films a{flex-direction:column;gap:4px;padding:14px 20px}.films b{width:auto}}
`;
// japonês: letra do sistema (uma fonte de kanji pesa megabytes), quebra de
// linha por palavra e títulos um pouco menores, porque cada letra é larga
const JA_CSS = String.raw`:root:lang(ja) body{font-family:'Space Grotesk',"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic UI",Meiryo,"Noto Sans JP","Noto Sans CJK JP",sans-serif;line-height:1.7;line-break:strict;word-break:auto-phrase}
:lang(ja) :is(h1,h2,h3,dt,b,.word){letter-spacing:-.01em!important;line-height:1.2!important}
:lang(ja) :is(p,dd,.how ol,.app ol,.films span,.ba span,.app-t p,.app-why){line-height:1.65!important;letter-spacing:0!important}
:lang(ja) .intro h1{font-size:9.6cqw}
:lang(ja) .topic .intro h1,:lang(ja).topic .intro h1{font-size:clamp(36px,5.2cqw,110px)}
:lang(ja) :is(.txt,.faq,.keep,.steps,.ja,.play,.app) :is(p,dd,li){word-break:normal;text-wrap:pretty}
.modes,.modes li{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
:lang(ja) .intro p{max-width:26em;font-size:clamp(18px,1.55cqw,30px)}
:lang(ja) h2{font-size:clamp(30px,4.6vw,76px)}
:lang(ja) :is(.try h2,.talk h2){font-size:clamp(28px,3.4vw,60px)}
:lang(ja) .faq h3{font-size:clamp(21px,1.85vw,34px)}
:lang(ja) .txt h3{font-size:clamp(23px,2.2vw,40px)}
:lang(ja) .txt p{font-size:clamp(14px,1.1vw,18px)}
:lang(ja) .keep dt{font-size:clamp(24px,2.6vw,46px)}
:lang(ja) .word{font-size:clamp(27px,4cqw,80px);line-height:1.4!important}
:lang(ja) .ba b{font-size:clamp(21px,2.3cqw,46px)}
:lang(ja) .films b{font-size:clamp(20px,1.8cqw,34px)}
:lang(ja) .steps h3{font-size:clamp(21px,2cqw,36px)}
@media(max-width:767px){.modes{grid-template-columns:minmax(0,1fr)}:lang(ja) .intro h1{font-size:19cqw}:lang(ja) .topic .intro h1,:lang(ja).topic .intro h1{font-size:10.4cqw}:lang(ja) .faq h3{font-size:22px}:lang(ja) .do .btn{padding-inline:12px}}
`;
// os dois jeitos de escrever kata, riscados com barras, quadrados e arcos: a
// parte da esquerda é a mesma nos dois; a cor marca o que muda
const JA = [
  ['形', '#ea4530', 'M4 15H58M0 47H62M46 15V100M20 15V47Q20 84 2 97', 'M96 4Q88 24 68 30M98 35Q90 56 68 63M100 66Q92 90 66 97'],
  ['型', '#f1eec0', 'M4 10H58M0 31H62M46 10V56M20 10V31Q20 48 5 55M73 10V40M93 4V56', 'M50 60V95M16 73H84M0 95H100'],
];
const INK = ['#f1eec0', '#ea4530', '#ea4530', '#f1eec0', '#f1eec0', '#ea4530', '#f1eec0', '#3aa1d8', '#ea4530', '#f1eec0', '#3aa1d8'];
// o que o Kata faz, em nomes que as pessoas procuram (só o que existe mesmo)
const FEATURES = {
  pt: ['Gerador procedural de texturas', 'Gerador de padrões geométricos sem emenda', 'Dither em fotos, vídeos e câmera', 'Editor pra distorcer fotos e vídeos, com camadas', 'Efeitos de glitch, databending, datamosh e VHS', 'Gradientes animados', 'Tipografia feita de formas', 'Visualizador de som', 'Gráficos a partir de CSV e Excel', 'Exporta PNG, SVG e vídeo'],
  en: ['Procedural texture generator', 'Seamless geometric pattern generator', 'Dithering for photos, video and camera', 'Layered editor to distort photos and video', 'Glitch, databending, datamosh and VHS effects', 'Animated gradients', 'Type made of shapes', 'Sound-reactive art', 'Data visualization as generative art', 'Exports PNG, SVG and video'],
};
// o que a busca lê: o nome do site, quem fez e o que é cada página
const ld = (t) => {
  const me = { '@type': 'Person', '@id': 'https://kenjilambert.com/#kenji', name: 'Kenji Lambert', jobTitle: 'Designer', nationality: { '@type': 'Country', name: { pt: 'Brasil', en: 'Brazil', ja: 'ブラジル' }[key(t)] }, url: 'https://kenjilambert.com', sameAs: ['https://www.linkedin.com/in/kenjilambert/', 'https://www.instagram.com/kenjilambert/', 'https://www.behance.net/kenjilambert'] };
  const site = { '@type': 'WebSite', '@id': SITE + '/#site', name: 'Kata', alternateName: ['Kata by Kenji Lambert', 'kata.kenjilambert.com'], url: SITE + '/', inLanguage: ['pt-BR', 'en', 'ja'], publisher: { '@id': me['@id'] } };
  const app = { '@type': 'WebApplication', '@id': SITE + '/#app', name: 'Kata', url: SITE + '/', description: T[key(t)].more.lead, featureList: FEATURES[key(t)], image: SITE + '/icons/kata-link.jpg', applicationCategory: 'DesignApplication', operatingSystem: 'Web, Windows, macOS', inLanguage: ['pt-BR', 'en', 'ja'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' }, author: { '@id': me['@id'] }, creator: { '@id': me['@id'] } };
  const here = { '@type': 'WebPage', '@id': SITE + t.path + '#page', url: SITE + t.path, name: t.title, description: t.desc, inLanguage: t.html, isPartOf: { '@id': site['@id'] }, about: { '@id': app['@id'] }, author: { '@id': me['@id'] } };
  return { '@context': 'https://schema.org', '@graph': t.path === '/' ? [site, app, me] : [site, app, me, here] };
};
const head = (t) => `<!doctype html>
<html lang="${t.html}" data-fixed="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${t.desc}">
<link rel="canonical" href="${SITE}${t.path}">
<link rel="alternate" hreflang="pt-BR" href="${SITE}${t.pt}">
<link rel="alternate" hreflang="en" href="${SITE}${t.en}">
<link rel="alternate" hreflang="ja" href="${SITE}${t.ja}">
<link rel="alternate" hreflang="x-default" href="${SITE}${t.en}">
<meta name="theme-color" content="#0a0a0a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kata">
<meta property="og:title" content="${t.title}">
<meta property="og:description" content="${t.desc}">
<meta property="og:url" content="${SITE}${t.path}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:image" content="${SITE}/icons/kata-link.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="600">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icons/icon-192.png">
<link rel="preload" href="/fonts/space-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">${JSON.stringify(ld(t))}</script>
<style>${CSS}${key(t) === 'ja' ? JA_CSS : ''}</style>
<!-- assets:importmap:start --><!-- assets:importmap:end -->
</head>
`;
const talk = (t) => `<section class="talk" id="contato">
<div><h2>${t.talk}</h2><div class="bug-home"></div><p>${t.talkSay}</p><a class="mail" href="${MAIL(t)}">kenjilambert@gmail.com</a><p class="bio">${t.bio} <a href="https://kenjilambert.com">kenjilambert.com</a></p></div>
<form class="write" novalidate hidden data-wait="${t.f.wait}" data-done="${t.f.done}" data-fail="${t.f.fail}" data-empty="${t.f.empty}" data-mail="${t.f.bad}">
<label>${t.f.name}<input name="name" maxlength="80" autocomplete="name"></label>
<label>${t.f.mail}<input name="mail" type="email" maxlength="160" autocomplete="email"></label>
<label>${t.f.msg}<textarea name="msg" maxlength="4000" required></textarea></label>
<label class="trap" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
<div class="send"><button class="btn">${t.f.go}</button><p class="note" role="status"></p></div>
</form>
</section>
`;
const topics = (lang, but) => TOPICS.filter((x) => x !== but).map((x) => `<a href="${x[lang].path}">${x[lang].h}</a>`).join('');
const foot = (t) => `</main>
<canvas class="mural end" data-shift="2" aria-hidden="true"></canvas>
<footer><a href="https://kenjilambert.com">${t.by}</a>${topics(key(t))}<a href="${P[key(t)].path}">${P[key(t)].h}</a><a href="${MAIL(t)}">${t.mail}</a></footer>
<canvas class="bug" aria-hidden="true"></canvas>
</div>
<script type="module" src="/sobre/pagina.js"></script>
<script type="module" src="/sobre/contato.js"></script>
</body>
</html>
`;
// os cinco vídeos: um player grande e a lista ao lado. Sem JS, cada um abre o arquivo
const FILMS = ['pt', 'en', 'ja'].filter((l) => fs.existsSync(new URL(`../sobre/video/azulejo-${l}.mp4`, import.meta.url)));
const films = (t) => {
  const l = FILMS.includes(key(t)) ? key(t) : 'en';
  const all = Object.entries(t.vid.v);
  const file = (id, x) => `/sobre/video/${id}-${l}.${x}`;
  return `<section class="films" id="videos">
<h2>${t.vid.h}</h2>
<div><video controls playsinline muted preload="none" width="1920" height="1080" poster="${file(all[0][0], 'webp')}" src="${file(all[0][0], 'mp4')}" aria-label="${all[0][1].join('. ')}"></video>
<ul>${all.map(([id, [name, say]], i) => `<li style="--c:${['#ea4530', '#3aa1d8', '#f1eec0', '#ea4530', '#3aa1d8'][i]}"><a href="${file(id, 'mp4')}"${i ? '' : ' aria-current="true"'}><b>${name}</b><span>${say}</span></a></li>`).join('')}</ul></div>
</section>
`;
};
// só a apresentação leva este estilo; as páginas de busca não têm a seção
const PAIRS_CSS = String.raw`.ba{background:#0a0a0a;color:#f1eec0}
.ba h2{padding:4cqw 2.4cqw}
.ba>div{display:grid;grid-template-columns:1fr 1fr}
.ba figure{margin:0;display:flex;flex-direction:column}
.ba figure>div{--at:34%;position:relative;overflow:hidden}
.ba img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover}
.ba figure:first-child{grid-column:1/-1}
.ba figure:first-child img{aspect-ratio:2}
.ba .old{position:absolute;inset:0;height:100%;clip-path:inset(0 calc(100% - var(--at)) 0 0)}
.ba figure>div::after{content:"";position:absolute;inset:0 auto 0 calc(var(--at) - 3px);width:6px;background:var(--c);pointer-events:none}
.ba figure>div::before{content:"";position:absolute;z-index:1;top:50%;left:var(--at);width:56px;height:56px;border-radius:50%;background:var(--c) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 56'%3E%3Cpath d='M23 18v20L12 28zM33 18v20l11-10z' fill='%230a0a0a'/%3E%3C/svg%3E");transform:translate(-50%,-50%);pointer-events:none}
.ba input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}
.ba figure>div:has(:focus-visible){outline:4px solid var(--c);outline-offset:-4px}
.ba figcaption{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:1.6cqw;align-items:end;padding:1.4cqw 2.4cqw;background:var(--c);color:#0a0a0a}
.ba b{font-size:clamp(24px,3cqw,60px);line-height:1;letter-spacing:-.03em;text-wrap:balance}
.ba span{font-size:clamp(15px,1.25cqw,23px);line-height:1.25;text-wrap:balance}
@media(max-width:767px){.ba>div{grid-template-columns:1fr}.ba figure:first-child img{aspect-ratio:1}.ba h2{padding:48px 20px 24px}.ba figcaption{padding:16px 20px}}
`;
// a mesma cena antes e depois: arrastar a barra mostra um lado ou o outro
const pairs = (t) => `<section class="ba" id="${t.html === 'pt-BR' ? 'antes-e-depois' : 'before-after'}">
<h2>${t.ba.h}</h2>
<div>${['felt', 'vhs', 'knit', 'foil', 'ridge'].map((id, i) => `<figure style="--c:${['#f1eec0', '#ea4530', '#3aa1d8', '#f1eec0', '#ea4530'][i]}"><div><img src="/sobre/arte/depois-${id}.webp" alt="${t.ba.after}: ${t.ba.v[i][0]}" width="${i ? 1200 : 2000}" height="${i ? 1200 : 1000}" loading="lazy"><img class="old" src="/sobre/arte/antes-${id}.webp" alt="${t.ba.before}" width="${i ? 1200 : 2000}" height="${i ? 1200 : 1000}" loading="lazy"><input type="range" min="0" max="100" value="34" aria-label="${t.ba.drag}: ${t.ba.v[i][0]}"></div><figcaption><b>${t.ba.v[i][0]}</b><span>${t.ba.v[i][1]}</span></figcaption></figure>`).join('')}</div>
</section>
`;
// a página: o que é, como funciona, os onze modos, perguntas e contato
const openIt = (t, name) => (key(t) === 'ja' ? `${name}を${t.go}` : `${t.go} ${name}`);
const page = (t) => `${head(t).replace('</style>', () => PAIRS_CSS + '</style>')}<body>
<div class="wrap">
<header class="intro">
<div><h1>${t.more.h}</h1><p>${t.more.lead}</p><nav><a class="btn" href="/?lang=${key(t)}">${t.open}</a><a class="lang" href="#videos">${t.vid.nav}</a><a class="lang" href="#baixar">${t.app.nav}</a><span class="tongues">${tongues(paths(T), key(t))}</span></nav></div>
<canvas class="mural" data-cols="3" aria-hidden="true"></canvas>
</header>
<main>
<h2 class="word">${t.more.name}</h2>
<div class="ja">
${t.more.ja.map(([a, b], i) => `<div style="--c:${['#f1eec0', '#3aa1d8'][i]}"><svg viewBox="0 0 100 100" role="img" aria-label="${JA[i][0]}" lang="ja" fill="none" stroke-width="10.5"><path stroke="#0a0a0a" d="${JA[i][2]}"/><path stroke="${JA[i][1]}" d="${JA[i][3]}"/></svg><div><h3>${a}</h3><p>${b}</p></div></div>`).join('\n')}
</div>
<section class="path">
<h2>${t.more.steps}</h2>
<ol class="steps">
${t.more.s.map(([a, b]) => `<li><canvas aria-hidden="true"></canvas><h3>${a}</h3><p>${b}</p></li>`).join('\n')}
</ol>
<p class="hint">${t.more.hint}</p>
</section>
${films(t)}${pairs(t)}<section class="play"><div><h2>${t.dit[0]}</h2><p>${t.dit[1]} ${t.dit[3]}</p><p>${t.dit[2]}</p></div><canvas aria-hidden="true"></canvas></section>
<h2>${t.modes}</h2>
<ul class="modes">
${Object.entries(t.m).map(([id, [name, say]], i) => `<li data-id="${id}"><img src="/sobre/arte/${id}.webp" width="640" height="640" alt="${t.alt(name)}" loading="lazy"><div class="txt" style="--c:${INK[i]}"><h3>${name}</h3><p>${say}</p><a href="/?lang=${key(t)}#${id}" aria-label="${openIt(t, name)}">${t.go}</a></div></li>`).join('\n')}
</ul>
<section class="app" id="baixar">
<div class="app-t"><h2>${t.app.h}</h2><p>${t.app.lead}</p></div>
<div style="--c:#3aa1d8"><h3>${t.app.win[0]}</h3><p>${t.app.win[1]}</p><nav><a class="btn" href="${GET}Kata-Windows.exe">${t.app.win[2]}</a></nav><ol>${t.app.win[3].map((x) => `<li><span>${x}</span></li>`).join('')}</ol></div>
<div style="--c:#f1eec0"><h3>${t.app.mac[0]}</h3><p>${t.app.mac[1]}</p><nav><a class="btn" href="${GET}Kata-Mac-Apple.dmg">${t.app.mac[2][0]}</a><a class="btn" href="${GET}Kata-Mac-Intel.dmg">${t.app.mac[2][1]}</a></nav><ol>${t.app.mac[3].map((x) => `<li><span>${x}</span></li>`).join('')}</ol></div>
<div class="app-why"><p>${t.app.why}</p><details><summary>${t.sum}</summary><div class="sums">${Object.entries(SUMS).map(([n, x]) => `<p><b>${n}</b> ${x.version}<br><code>${x.sha256}</code></p>`).join('')}</div></details></div>
</section>
<h2 id="direitos">${t.more.keep}</h2>
<dl class="keep">
${t.more.k.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('\n')}
</dl>
<h2>${t.ask}</h2>
<div class="faq">
${t.faq.map(([q, a], i) => `<section style="--c:${['#ea4530', '#f1eec0', '#3aa1d8', '#f1eec0'][i]}"><h3>${q}</h3><p>${a}</p></section>`).join('\n')}
</div>
<h2 id="novidades">${t.newsH}</h2>
<dl class="keep">
${t.news.map(([a, b]) => `<div><dt class="day">${a}</dt><dd>${b}</dd></div>`).join('\n')}
</dl>
${talk(t)}${foot(t)}`;
const out = (path, html) => {
  const url = new URL(`..${path}`, import.meta.url);
  fs.mkdirSync(url, { recursive: true });
  // em japonês não vai espaço depois de ponto e vírgula
  fs.writeFileSync(new URL('index.html', url), path.startsWith('/ja/') ? html.replace(/([、。！？）」：]) (?=\S)/g, '$1') : html);
};
for (const t of Object.values(T)) out(t.path, page({ ...t, ...paths(T) }));
// a ferramenta que funciona dentro de cada página de busca (sobre/ferramenta.js)
const TRY = {
  pt: { size: 'Tamanho dos pontos', hard: 'Contraste', look: 'Forma', looks: ['Pontos', 'Linhas', 'Formas', 'Losangos'], optics: ['Esfera', 'Ondas', 'Moiré'], angle: 'Ângulo', cut: 'Slices', split: 'RGB split', melt: 'Melt', sort: 'Pixel sort', count: 'Quantidade', force: 'Força', grid: 'Grid', times: 'Repetições', spin: 'Rotação', wild: 'Random', grow: 'Encolher nas bordas', ink: 'Cor do fundo', inks: ['Preto', 'Creme', 'Vermelho', 'Azul'], pick: 'Escolher foto', song: 'Escolher música', play: 'Tocar', stop: 'Pausar', word: 'Sua palavra', first: 'KATA', bleed: 'Color bleed', shake: 'Jitter', wear: 'Fita gasta', scan: 'Scanlines', kinds: ['Misturadas', 'Redondas', 'Retas'], views: ['Barras', 'Roda', 'Azulejos'], react: 'Reação', gap: 'Espaço', badSong: 'Não consegui abrir esse arquivo. Tente MP3, WAV ou M4A.', mix: 'Sortear', png: 'Baixar PNG', svg: 'Baixar SVG', bad: 'Não consegui abrir esse arquivo. Tente JPG, PNG ou WebP.', tip: { dither: 'A foto fica no seu aparelho.', tone: 'A foto fica no seu aparelho.', glitch: 'A foto fica no seu aparelho.', vhs: 'A foto fica no seu aparelho.', sound: 'A música fica no seu aparelho.', type: '', optic: '', tile: 'Clique numa forma pra trocar. O arquivo é um azulejo que repete sem emenda.', rules: '' }, art: 'Prévia da arte' },
  en: { size: 'Dot size', hard: 'Contrast', look: 'Shape', looks: ['Dots', 'Lines', 'Shapes', 'Diamonds'], optics: ['Sphere', 'Waves', 'Moiré'], angle: 'Angle', cut: 'Slices', split: 'RGB split', melt: 'Melt', sort: 'Pixel sort', count: 'Amount', force: 'Strength', grid: 'Grid', times: 'Repeats', spin: 'Rotation', wild: 'Random', grow: 'Shrink at the edges', ink: 'Background color', inks: ['Black', 'Cream', 'Red', 'Blue'], pick: 'Choose photo', song: 'Choose song', play: 'Play', stop: 'Pause', word: 'Your word', first: 'KATA', bleed: 'Color bleed', shake: 'Jitter', wear: 'Tape wear', scan: 'Scanlines', kinds: ['Mixed', 'Round', 'Straight'], views: ['Bars', 'Wheel', 'Tiles'], react: 'Reaction', gap: 'Space', badSong: 'I couldn’t open that file. Try MP3, WAV or M4A.', mix: 'Shuffle', png: 'Download PNG', svg: 'Download SVG', bad: 'I couldn’t open that file. Try JPG, PNG or WebP.', tip: { dither: 'Your photo stays on your device.', tone: 'Your photo stays on your device.', glitch: 'Your photo stays on your device.', vhs: 'Your photo stays on your device.', sound: 'Your song stays on your device.', type: '', optic: '', tile: 'Click a shape to change it. The file is one tile that repeats with no seams.', rules: '' }, art: 'Art preview' },
};
TRY.ja = JP.TRY;
const tryIt = (x, lang) => {
  const w = TRY[lang];
  const next = (x.next ? TOPICS.find((y) => y.kind === x.next) : TOPICS[TOPICS.indexOf(x) + 1])[lang];
  const slide = (name, min, max, value, step = 1) => `<label class="sl"><span>${w[name]}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  const pick = (name, list, on) => `<fieldset class="seg"><legend>${w[name]}</legend><div>${list.map(([v, say]) => `<label><input type="radio" name="${name}" value="${v}"${v === on ? ' checked' : ''}><span>${say}</span></label>`).join('')}</div></fieldset>`;
  const ink = `<fieldset class="ink"><legend>${w.ink}</legend><div>${['#0a0a0a', '#f1eec0', '#ea4530', '#3aa1d8'].map((c, i) => `<label style="--i:${c}"><input type="radio" name="ink" value="${i}" aria-label="${w.inks[i]}"${i === (x.ink || 0) ? ' checked' : ''}></label>`).join('')}</div></fieldset>`;
  const set = {
    dither: pick('look', [['dot', w.looks[0]], ['line', w.looks[1]], ['kata', w.looks[2]]], 'kata') + slide('size', 0, 124, 96) + slide('hard', 0, 100, 10),
    tile: pick('grid', [[2, '2×2'], [3, '3×3'], [4, '4×4']], 3) + slide('times', 1, 10, 3),
    tone: pick('look', [['dot', w.looks[0]], ['line', w.looks[1]], ['gem', w.looks[3]]], 'dot') + slide('size', 0, 100, 62) + slide('angle', 0, 90, 45, 5) + slide('hard', 0, 100, 20),
    glitch: slide('cut', 0, 100, 55) + slide('split', 0, 100, 35) + slide('melt', 0, 100, 30) + slide('sort', 0, 100, 45),
    optic: pick('look', [['ball', w.optics[0]], ['wave', w.optics[1]], ['moire', w.optics[2]]], 'ball') + slide('count', 8, 40, 20) + slide('force', 0, 100, 70) + slide('spin', 0, 90, 0, 5),
    vhs: slide('bleed', 0, 100, 55) + slide('shake', 0, 100, 30) + slide('wear', 0, 100, 40) + slide('scan', 0, 100, 35),
    type: `<label class="wd"><span>${w.word}</span><input type="text" name="word" maxlength="24" value="${w.first}" autocomplete="off" spellcheck="false"></label>` + pick('look', [['mix', w.kinds[0]], ['round', w.kinds[1]], ['flat', w.kinds[2]]], 'mix') + slide('gap', 0, 60, 0) + slide('wild', 0, 100, 0),
    sound: pick('look', [['bars', w.views[0]], ['wheel', w.views[1]], ['tiles', w.views[2]]], 'bars') + slide('count', 8, 48, 20) + slide('react', 20, 200, 100),
    rules: slide('grid', 3, 30, 12) + slide('spin', 0, 90, 45, 5) + slide('wild', 0, 100, 10) + slide('grow', 0, 100, 60),
  }[x.kind];
  const photo = ['dither', 'tone', 'glitch', 'vhs'].includes(x.kind);
  const pixel = ['glitch', 'vhs'].includes(x.kind); // feito de pixel: não tem SVG nem cor de fundo
  const [a, b] = x.kind === 'sound' ? ['song', 'play'] : photo ? ['pick', 'png'] : ['mix', 'svg'];
  const list = [a, b, ...(x.kind === 'sound' ? ['png', 'svg'] : [pixel ? 'mix' : photo ? 'svg' : 'png'])];
  return `<section class="try" data-tool="${x.kind}" data-file="${x[lang].path.split('/').at(-2)}" style="--c:${x.bg === '#3aa1d8' ? '#ea4530' : '#3aa1d8'}">
<canvas role="img" aria-label="${w.art}"></canvas>
<div><h2>${x[lang].tool[0]}</h2>
${set}${pixel ? '' : ink}
<div class="do">${list.map((k) => `<button class="btn" type="button" data-do="${k}"${k === 'play' ? ` data-stop="${w.stop}"` : ''}>${w[k]}</button>`).join('')}</div>
${photo || x.kind === 'sound' ? `<input type="file" accept="${photo ? 'image' : 'audio'}/*" hidden><p class="note" role="status" data-bad="${photo ? w.bad : w.badSong}"></p>` : ''}
<p>${w.tip[x.kind]} ${x[lang].tool[1]} <a href="${next.path}">${x[lang].tool[2]}</a>${x[lang].tool[3] || '.'}</p></div>
</section>`;
};
// uma página por assunto que a pessoa procura (tools/busca.mjs)
for (const x of TOPICS)
  for (const lang of Object.keys(LANGS)) {
    const b = T[lang];
    const t = { ...b, ...x[lang], ...paths(x) };
    out(t.path, `${head(t)}<body class="topic">
<div class="wrap">
<header class="intro" style="background:${x.bg}">
<div><h1>${lang === 'ja' ? t.h.replace(/(ジェネレーター|デザイン|エフェクト|ビジュアライザー)$/, '<wbr>$1') : t.h}</h1><p>${t.lead}</p><nav><a class="btn" href="/?lang=${lang}#${x.ids[0]}">${b.open}</a><a class="lang" href="${b.path}">${b.more.h}</a><span class="tongues">${tongues(paths(x), lang)}</span></nav></div>
<canvas class="mural" data-cols="3" aria-hidden="true"></canvas>
</header>
<main>
${tryIt(x, lang)}
<section class="how"><h2>${t.how}</h2><ol>${t.steps.map((s) => `<li><span>${s}</span></li>`).join('')}</ol></section>
<h2>${t.modes}</h2>
<ul class="modes">
${x.ids.map((id, i) => `<li data-id="${id}"><img src="/sobre/arte/${id}.webp" width="640" height="640" alt="${b.alt(b.m[id][0])}" loading="lazy"><div class="txt" style="--c:${['#ea4530', '#f1eec0', '#3aa1d8', '#ea4530'][i]}"><h3>${b.m[id][0]}</h3><p>${b.m[id][1]}</p><a href="/?lang=${key(t)}#${id}" aria-label="${openIt(b, b.m[id][0])}">${b.go}</a></div></li>`).join('\n')}
</ul>
<h2>${b.ask}</h2>
<div class="faq">
${t.faq.map(([q, a], i) => `<section style="--c:${['#ea4530', '#f1eec0', '#3aa1d8', '#f1eec0'][i]}"><h3>${q}</h3><p>${a}</p></section>`).join('\n')}
</div>
</main>
<canvas class="mural end" data-shift="2" aria-hidden="true"></canvas>
<footer><a href="https://kenjilambert.com">${b.by}</a>${topics(lang, x)}<a href="${P[lang].path}">${P[lang].h}</a></footer>
</div>
<script type="module" src="/sobre/pagina.js"></script>
<script type="module" src="/sobre/ferramenta.js"></script>
</body>
</html>
`);
  }
// a página inicial leva os mesmos dados
{
  const home = new URL('../index.html', import.meta.url);
  const was = fs.readFileSync(home, 'utf8');
  fs.writeFileSync(home, was.replace(/<script type="application\/ld\+json">.*?<\/script>/s, () => `<script type="application/ld+json">${JSON.stringify(ld({ ...T.pt, path: '/' }))}</script>`));
}
// sem script: só texto e um azulejo do Kata
const TILE = `<svg class="mural" viewBox="0 0 6 6" aria-hidden="true"><path fill="#0a0a0a" d="M0 0h6v6H0z"/><path fill="#f1eec0" d="M0 0h2v2a2 2 0 0 1-2-2zM4 2l2 2H4zM2 6a2 2 0 0 1 2-2v2z"/><path fill="#3aa1d8" d="M2 0h2v2zM0 4a2 2 0 0 1 2-2v2zM4 4h2a2 2 0 0 1-2 2z"/><path fill="#ea4530" d="M4 0h2L4 2zM3 2l1 1-1 1-1-1zM0 4l2 2H0z"/></svg>`;
for (const [lang, p] of Object.entries(P)) {
  const t = { ...T[lang], path: p.path, title: p.title, desc: p.desc, ...paths(P) };
  const html = `${head(t).replace(/<script type="application\/ld\+json">.*?<\/script>\n/s, '').replace('<!-- assets:importmap:start --><!-- assets:importmap:end -->\n', '')}<body>
<div class="wrap">
<header class="intro" style="background:#3aa1d8">
<div><h1 style="font-size:${lang === 'ja' ? 'clamp(38px,6cqw,120px)' : 'clamp(52px,8cqw,150px)'}">${p.h}</h1><p>${p.lead}</p><nav><a class="btn" href="/?lang=${key(t)}">${t.open}</a><span class="tongues">${tongues(paths(P), lang)}</span></nav></div>
${TILE}
</header>
<main>
<dl class="keep" style="margin:0">
${p.rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('\n')}
</dl>
<section class="path" id="apagar"><h2>${p.del[0]}</h2><div style="display:grid;gap:20px;max-width:760px;padding:0 max(20px,2.4cqw);font-size:clamp(18px,1.6cqw,26px)"><p>${p.del[1]}</p><p>${p.del[2]} <a href="mailto:kenjilambert@gmail.com">kenjilambert@gmail.com</a></p></div></section>
</main>
<footer><span style="display:inline-flex;align-items:center">${p.when}</span><a href="${T[lang].path}">${T[lang].more.h}</a></footer>
</div>
</body>
</html>
`;
  out(p.path, html);
}
const group = (o) => Object.values(paths(o)).map((p) => `  <url><loc>${SITE}${p}</loc>${alts(paths(o))}</url>`).join('\n');
fs.writeFileSync(new URL('../sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url><loc>${SITE}/</loc></url>
${group(T)}
${TOPICS.map(group).join('\n')}
${group(P)}
</urlset>
`);
// resumo pra quem lê com um assistente. Não tem prova de que ajude a aparecer
// em resposta de IA; custa pouco e só diz o que o site já diz.
fs.writeFileSync(new URL('../llms.txt', import.meta.url), `# Kata

> ${T.en.more.lead} No account needed, no watermark, runs in the browser. Interface in English, Portuguese and Japanese.

## Pages

- [Open Kata](${SITE}/?lang=en): the tool itself
- [What is Kata](${SITE}/en/): the eleven modes, formats, privacy and desktop apps
${TOPICS.map((x) => `- [${x.en.h}](${SITE}${x.en.path}): ${x.en.lead}`).join('\n')}
- [Privacy](${SITE}/en/privacy/): what is stored and how to delete it

## Modes

${Object.values(T.en.m).map(([a, b]) => `- ${a}: ${b}`).join('\n')}

## Questions

${T.en.faq.map(([q, a]) => `- ${q} ${a}`).join('\n')}

## 日本語

- [${T.ja.more.h}](${SITE}${T.ja.path})
${TOPICS.map((x) => `- [${x.ja.h}](${SITE}${x.ja.path}): ${x.ja.lead}`).join('\n')}

## Em português

- [O que é o Kata](${SITE}/sobre/)
${TOPICS.map((x) => `- [${x.pt.h}](${SITE}${x.pt.path}): ${x.pt.lead}`).join('\n')}
`);
