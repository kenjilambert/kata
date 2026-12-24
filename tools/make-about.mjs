// Gera sobre/index.html e en/index.html: a apresentação do Kata em texto, que
// é o que a busca consegue ler. Rodar com `node tools/make-about.mjs`.
import fs from 'node:fs';
const SITE = 'https://kata.kenjilambert.com';
const T = {
  pt: {
    path: '/sobre/', html: 'pt-BR', locale: 'pt_BR', other: ['/en/', 'English', 'en'],
    title: 'Kata: dez jeitos de criar padrões, dither e arte geométrica',
    desc: 'Dez modos pra criar padrões geométricos, dither, tipografia e arte com fotos, som e câmera no navegador. Grátis, sem cadastro.',
    lead: 'Crie padrões, dither e arte geométrica no navegador. É grátis e não pede cadastro.',
    open: 'Abrir o Kata', go: 'Abrir', modes: 'Dez jeitos de criar', alt: (n) => `Arte feita no modo ${n} do Kata`,
    m: {
      'grid-icons': ['Azulejo', 'Monte um desenho com quadrados, círculos e triângulos. Escolha a grade e as cores, ou deixe sortear.'],
      mosaic: ['Mosaico', 'Repita o azulejo até virar uma estampa sem emenda. Dá pra levar pro Illustrator como padrão.'],
      texture: ['Textura', 'Transforme foto ou vídeo em pontos, linhas e formas com dither.'],
      object: ['Objeto', 'Gire um cubo mágico em 3D coberto com os seus padrões e baixe pra imprimir em 3D.'],
      gradient: ['Gradiente', 'Faça degradês animados em que cada ponto do dither é uma forma.'],
      illusion: ['Labirinto', 'Crie padrões que giram e enganam o olho, do caleidoscópio ao moiré.'],
      type: ['Fontes', 'Escreva uma palavra e veja cada letra virar um desenho de formas.'],
      sound: ['Som', 'Envie um áudio ou ligue o microfone e a arte se mexe com a música.'],
      video: ['Espelho', 'Ligue a câmera ou envie um vídeo e se veja feito de azulejos.'],
      studio: ['Studio', 'Abra uma foto, distorça, aplique dither e misture camadas e texto. É o editor de imagem do Kata.'],
    },
    dit: ['O que é dither?', 'É um jeito de mostrar tons e degradês usando poucas cores: os pontos crescem onde tem luz e encolhem onde tem sombra. No Kata, cada ponto pode ser um quadrado, um círculo, um triângulo e outras formas.', 'Passe o mouse ou o dedo na arte.'],
    ask: 'Perguntas', moreLink: 'O que é o Kata',
    more: {
      path: '/sobre/saiba-mais/', other: ['/en/about/', 'English', 'en'],
      title: 'O que é o Kata e como ele transforma formas em arte', desc: 'O Kata é uma ferramenta grátis pra criar arte com formas simples. Veja como um quadrado vira azulejo, estampa e dither.',
      h: 'O que é o Kata', lead: 'É uma ferramenta pra criar arte com formas simples. Você escolhe as formas, as cores e o quanto quer bagunçar.',
      name: 'Kata é uma palavra japonesa. Quer dizer forma, molde.',
      steps: 'De uma forma a uma estampa',
      s: [['Uma forma', 'Tudo começa com um círculo, um triângulo ou um losango.'], ['Um azulejo', 'As formas se juntam numa grade pequena.'], ['Uma estampa', 'O azulejo se repete até cobrir tudo.'], ['Um dither', 'As mesmas formas crescem e encolhem pra desenhar luz e sombra.']],
      hint: 'Clique num quadrado pra trocar as formas.',
      keep: 'Onde fica o que você cria',
      k: [['Sua galeria', 'Fica guardada neste navegador. Se você limpar os dados dele, ela some, então baixe o que importa.'], ['Suas visitas', 'São contadas sem dizer quem você é. O Google Analytics só entra se você aceitar os cookies.']],
      ten: 'Ver os dez modos',
    },
    faq: [
      ['O Kata é grátis?', 'Sim. Você abre, cria e baixa sem pagar e sem fazer cadastro.'],
      ['Preciso instalar alguma coisa?', 'Não. Ele roda no navegador do computador e do celular.'],
      ['Minhas fotos vão pra algum servidor?', 'Não. A imagem é processada no seu aparelho e não sai dele.'],
      ['Em que formato eu baixo?', 'PNG em todos os modos. Alguns também baixam SVG, GIF ou vídeo, e o Studio baixa PDF pra gráfica.'],
    ],
    talk: 'Viu um bug ou tem uma sugestão?', talkSay: 'Manda pra mim. Escreva aqui ou direto no email:',
    f: { name: 'Nome', mail: 'Seu email, se quiser resposta', msg: 'Mensagem', go: 'Enviar', wait: 'Enviando', done: 'Mensagem enviada. Obrigado!', fail: 'Não deu pra enviar. Tente de novo ou mande pelo email.', empty: 'Escreva uma mensagem antes de enviar.', bad: 'Confira o endereço de email.' },
    by: 'Feito por Kenji Lambert', mail: 'Mandar sugestão ou crítica', subject: 'Kata: sugestão',
  },
  en: {
    path: '/en/', html: 'en', locale: 'en_US', other: ['/sobre/', 'Português', 'pt-BR'],
    title: 'Kata: free pattern generator, dither tool and geometric art maker',
    desc: 'Ten modes to make geometric patterns, dithered images, type and art from photos, sound and camera, right in your browser. Free, no sign-up.',
    lead: 'Make patterns, dithered images and geometric art in your browser. It’s free, with no sign-up.',
    open: 'Open Kata', go: 'Open', modes: 'Ten ways to make art', alt: (n) => `Art made in Kata’s ${n} mode`,
    m: {
      'grid-icons': ['Tile', 'Build a design from squares, circles and triangles. Pick the grid and colors, or let it surprise you.'],
      mosaic: ['Mosaic', 'Repeat your tile into a seamless pattern. You can take it to Illustrator as a pattern swatch.'],
      texture: ['Texture', 'Turn a photo or video into dithered dots, lines and shapes.'],
      object: ['Object', 'Spin a 3D puzzle cube covered in your patterns, then download it for 3D printing.'],
      gradient: ['Gradient', 'Make animated gradients where every dither dot is a shape.'],
      illusion: ['Maze', 'Make patterns that spin and trick the eye, from kaleidoscopes to moiré.'],
      type: ['Type', 'Write a word and watch each letter become a drawing made of shapes.'],
      sound: ['Sound', 'Upload audio or turn on the mic and the art moves with the music.'],
      video: ['Mirror', 'Turn on your camera or upload a video and see yourself made of tiles.'],
      studio: ['Studio', 'Open a photo, distort it, dither it, and mix layers and text. This is Kata’s image editor.'],
    },
    dit: ['What is dithering?', 'It’s a way to show tones and gradients with very few colors: dots grow where there’s light and shrink where there’s shadow. In Kata each dot can be a square, a circle, a triangle and other shapes.', 'Move your mouse or finger over the art.'],
    ask: 'Questions', moreLink: 'What is Kata',
    more: {
      path: '/en/about/', other: ['/sobre/saiba-mais/', 'Português', 'pt-BR'],
      title: 'What is Kata and how it turns shapes into art', desc: 'Kata is a free tool for making art with simple shapes. See how one shape becomes a tile, a pattern and a dithered image.',
      h: 'What is Kata', lead: 'It’s a tool for making art with simple shapes. You pick the shapes, the colors and how messy it gets.',
      name: 'Kata is a Japanese word. It means form, or mold.',
      steps: 'From one shape to a pattern',
      s: [['A shape', 'It all starts with a circle, a triangle or a diamond.'], ['A tile', 'Shapes come together on a small grid.'], ['A pattern', 'The tile repeats until it covers everything.'], ['A dither', 'The same shapes grow and shrink to draw light and shadow.']],
      hint: 'Click a square to change the shapes.',
      keep: 'Where your work is kept',
      k: [['Your gallery', 'It’s saved in this browser. If you clear the browser’s data it goes away, so download what matters.'], ['Your visits', 'They’re counted without knowing who you are. Google Analytics only loads if you accept cookies.']],
      ten: 'See the ten modes',
    },
    faq: [
      ['Is Kata free?', 'Yes. Open it, make art and download it without paying or signing up.'],
      ['Do I need to install anything?', 'No. It runs in your browser, on a computer or a phone.'],
      ['Are my photos uploaded to a server?', 'No. Images are processed on your device and stay there.'],
      ['Which formats can I download?', 'PNG in every mode. Some modes also export SVG, GIF or video, and Studio exports PDF for print.'],
    ],
    talk: 'Found a bug or have a suggestion?', talkSay: 'Tell me. Write here or email me directly:',
    f: { name: 'Name', mail: 'Your email, if you want a reply', msg: 'Message', go: 'Send', wait: 'Sending', done: 'Message sent. Thank you!', fail: 'It didn’t send. Try again or use the email.', empty: 'Write a message before sending.', bad: 'Check the email address.' },
    by: 'Made by Kenji Lambert', mail: 'Send a suggestion', subject: 'Kata: suggestion',
  },
};
const MAIL = (t) => `mailto:kenjilambert@gmail.com?subject=${encodeURIComponent(t.subject)}`;
const COOKIES = `.cookie-card{position:fixed;right:24px;bottom:24px;left:24px;z-index:9;display:flex;align-items:center;gap:24px;max-width:760px;margin-left:auto;padding:16px 16px 16px 20px;border-radius:16px;background:#f1eec0;color:#0a0a0a;box-shadow:0 0 0 4px #0a0a0a;font-size:15px;line-height:1.4}
.cookie-card p{flex:1}.cookie-card div{display:flex;gap:8px}
.guide-btn{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:none;box-shadow:inset 0 0 0 1px #0a0a0a;color:#0a0a0a;font:inherit;font-weight:700;white-space:nowrap;cursor:pointer}
.guide-btn.is-yes{background:#3aa1d8;box-shadow:none}
@media(max-width:767px){.cookie-card{flex-direction:column;align-items:stretch;gap:14px;right:12px;bottom:12px;left:12px}.cookie-card div{display:grid;grid-template-columns:1fr 1fr}}`;
const CSS = `
@font-face{font-family:'Space Grotesk';src:url(/fonts/space-grotesk-latin.woff2) format('woff2');font-weight:300 700;font-display:swap}
*{box-sizing:border-box;margin:0}
body{background:#0a0a0a;color:#f1eec0;font:500 18px/1.45 'Space Grotesk',system-ui,sans-serif}
a{color:inherit}
a:focus-visible{outline:3px solid #3aa1d8;outline-offset:3px}
.mural{display:block;width:100%}
.wrap{position:relative;container-type:inline-size;overflow:clip}
.top{position:relative;display:grid;grid-template-columns:repeat(8,1fr);padding:12.5cqw 0}
.top .mural{position:absolute;inset:0;height:100%}
.name{position:relative;grid-column:1/5;height:25cqw;display:grid;align-items:center;padding-left:2.4cqw;background:#f1eec0;color:#0a0a0a;overflow:hidden}
h1{font-size:20.4cqw;font-weight:700;line-height:1;letter-spacing:-.05em;margin-top:-.1em}
.say{position:relative;grid-column:5/8;height:25cqw;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;padding:2.4cqw;background:#ea4530;color:#0a0a0a}
.say p{font-size:clamp(18px,2.6cqw,54px);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}
.say div{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px}
.end{aspect-ratio:8}
.btn{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:10px;background:#0a0a0a;color:#f1eec0;font-weight:700;text-decoration:none}
.btn:hover{background:#f1eec0;color:#0a0a0a}
.lang{display:inline-flex;align-items:center;min-height:44px;font-weight:700;text-underline-offset:4px}
h2{padding:min(8vw,110px) 2.4vw min(3vw,40px);font-size:clamp(36px,6vw,96px);line-height:.95;letter-spacing:-.04em}
.modes{display:grid;grid-template-columns:1fr 1fr;padding:0;list-style:none}
.modes li{position:relative;display:grid;grid-template-columns:1fr 1fr}
.modes img{display:block;width:100%;height:100%;aspect-ratio:1;object-fit:cover}
.txt{aspect-ratio:1;display:flex;flex-direction:column;align-items:flex-start;padding:1.8vw;background:var(--c);color:#0a0a0a}
.txt h3{font-size:clamp(24px,2.7vw,48px);line-height:1;letter-spacing:-.03em}
.txt p{margin-top:.7em;font-size:clamp(15px,1.25vw,21px);line-height:1.35;text-wrap:pretty}
.txt a{display:inline-flex;align-items:center;min-height:44px;margin-top:auto;font-weight:700;text-underline-offset:4px}
.modes li:nth-child(4n+3) .txt,.modes li:nth-child(4n+4) .txt{order:-1}
.txt a::after{content:'';position:absolute;inset:0}
.txt a:focus-visible{outline:0}.txt a:focus-visible::after{outline:4px solid #f1eec0;outline-offset:-8px}
.modes li:hover .txt{background:#0a0a0a;color:var(--c)}
.play{display:grid;grid-template-columns:1fr 1fr}
.play>div{display:flex;flex-direction:column;align-items:flex-start;gap:20px;min-height:44cqw;padding:min(6vw,80px) 2.4vw;background:#f1eec0;color:#0a0a0a}
.play h2{padding:0}
.play p{max-width:44ch;font-size:clamp(18px,1.5vw,24px)}
.play p+p{margin-top:auto;font-weight:700}
.play canvas{display:block;width:100%;height:100%;min-height:0;touch-action:pan-y;cursor:crosshair}
.faq{display:grid;grid-template-columns:repeat(4,1fr)}
.faq section{display:flex;flex-direction:column;justify-content:space-between;gap:24px;min-height:25cqw;padding:1.8vw;background:var(--c);color:#0a0a0a}
.faq h3{font-size:clamp(24px,2.4vw,44px);line-height:1.02;letter-spacing:-.03em;text-wrap:balance}
.faq p{font-size:clamp(16px,1.25vw,21px);line-height:1.35}
.talk{display:grid;grid-template-columns:1fr 1fr}
.talk>div{display:flex;flex-direction:column;align-items:flex-start;gap:24px;padding:min(6vw,72px) 2.4vw;background:#3aa1d8;color:#0a0a0a}
.talk h2{padding:0;font-size:clamp(34px,4.6vw,80px);text-wrap:balance}
.talk p{font-size:20px}
.bug-home{width:136px;aspect-ratio:1;margin:auto 0}
.bug{position:absolute;top:0;left:0;z-index:5;width:136px;height:136px;pointer-events:none;will-change:transform}
.intro{display:grid;grid-template-columns:5fr 3fr;background:#ea4530;color:#0a0a0a}
.intro>div{display:flex;flex-direction:column;align-items:flex-start;padding:2.4cqw}
.intro .mural{aspect-ratio:1}
.intro h1{margin:0;font-size:11cqw;line-height:.88;text-wrap:balance}
.intro p{max-width:30ch;margin:auto 0 24px;font-size:clamp(20px,2cqw,40px);line-height:1.15;letter-spacing:-.02em}
.intro nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px}
.word{padding:9cqw 2.4cqw;background:#f1eec0;color:#0a0a0a;font-size:clamp(34px,6.4cqw,130px);font-weight:700;line-height:1;letter-spacing:-.04em;text-wrap:balance}
.steps{display:grid;grid-template-columns:repeat(4,1fr);padding:0;list-style:none}
.steps canvas{display:block;width:100%;aspect-ratio:1;cursor:pointer}
.steps h3{padding:20px 2.4cqw 0;font-size:clamp(24px,2.4vw,44px);line-height:1.02;letter-spacing:-.03em}
.steps p{padding:10px 2.4cqw 0;font-size:clamp(16px,1.25vw,21px);line-height:1.35;text-wrap:pretty}
.hint{padding:28px 2.4cqw min(8vw,110px);font-weight:700}
.keep div{display:grid;grid-template-columns:1fr 1fr;gap:12px 24px;padding:24px 2.4cqw;border-top:1px solid #f1eec0}
.keep dt{font-size:clamp(28px,3.4vw,60px);font-weight:700;line-height:1;letter-spacing:-.03em}
.keep dd{margin:0;max-width:44ch;font-size:clamp(17px,1.5vw,24px);line-height:1.35}
.talk .mail{font-size:clamp(20px,2.1vw,36px);font-weight:700;letter-spacing:-.02em;text-underline-offset:6px;overflow-wrap:anywhere}
.write{display:grid;gap:18px;align-content:start;padding:min(6vw,72px) 2.4vw;background:#f1eec0;color:#0a0a0a}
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
@media(max-width:1100px){.faq{grid-template-columns:1fr 1fr}.faq section{min-height:36cqw;padding:20px}}
@media(max-width:767px){
.top{padding:25cqw 0}.name{grid-column:1/-1;height:50cqw;padding-left:4cqw}h1{font-size:41cqw}
.say{grid-column:1/-1;height:75cqw;padding:20px}.say p{font-size:28px}.end{aspect-ratio:4}
.modes{grid-template-columns:1fr}.txt{aspect-ratio:auto;padding:16px}.txt p{font-size:15px}
.modes img{aspect-ratio:auto;min-height:50vw}
.modes li .txt,.modes li:nth-child(4n+3) .txt,.modes li:nth-child(4n+4) .txt{order:0}.modes li:nth-child(even) .txt{order:-1}
h2{padding:64px 20px 24px}.play,.talk{grid-template-columns:1fr}.play>div,.talk>div,.write{padding:40px 20px}.play canvas{height:100cqw}
.faq{grid-template-columns:1fr}.faq section{min-height:0}.faq h3{font-size:28px}
footer{padding:16px 20px 24px}}
@media(max-width:767px){.bug-home,.bug{width:108px}.bug{height:108px}
.intro{grid-template-columns:1fr}.intro>div{padding:20px}.intro h1{font-size:23cqw}.intro p{margin:32px 0 24px;font-size:22px}
.word{padding:56px 20px}.steps{grid-template-columns:1fr 1fr;row-gap:32px}.steps h3{padding:14px 16px 0}.steps p{padding:6px 16px 0}.hint{padding:28px 20px 56px}
.keep div{grid-template-columns:1fr;padding:20px}}
@media(max-width:380px){.say p{font-size:24px}}
`;
// a landing é simples de propósito: nome, uma descrição e os dez modos
const LANDING = `
@font-face{font-family:'Space Grotesk';src:url(/fonts/space-grotesk-latin.woff2) format('woff2');font-weight:300 700;font-display:swap}
*{box-sizing:border-box;margin:0}
body{background:#0a0a0a;color:#f1eec0;font:500 18px/1.45 'Space Grotesk',system-ui,sans-serif}
a{color:inherit}
a:focus-visible{outline:3px solid #3aa1d8;outline-offset:3px}
.top{display:grid;grid-template-columns:repeat(4,1fr)}
.name{grid-column:span 2;aspect-ratio:2;display:grid;align-items:center;padding-left:4%;background:#f1eec0;color:#0a0a0a;overflow:hidden}
h1{font-size:21vw;font-weight:700;line-height:.8;letter-spacing:-.05em;margin-top:-.08em}
.say{grid-column:span 2;aspect-ratio:2;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;padding:2.4vw;background:#ea4530;color:#0a0a0a}
.say p{font-size:clamp(20px,2.6vw,44px);line-height:1.12;letter-spacing:-.02em;text-wrap:balance}
.say div{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px}
.btn{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:10px;background:#0a0a0a;color:#f1eec0;font-weight:700;text-decoration:none}
.btn:hover{background:#f1eec0;color:#0a0a0a}
.lang{display:inline-flex;align-items:center;min-height:44px;font-weight:700;text-underline-offset:4px}
h2{padding:min(8vw,110px) 2.4vw min(3vw,40px);font-size:clamp(36px,6vw,96px);line-height:.95;letter-spacing:-.04em}
.modes{display:grid;grid-template-columns:1fr 1fr;padding:0;list-style:none}
.modes li{display:grid;grid-template-columns:1fr 1fr}
.modes img{display:block;width:100%;height:100%;aspect-ratio:1;object-fit:cover}
.txt{aspect-ratio:1;display:flex;flex-direction:column;align-items:flex-start;padding:1.8vw;background:var(--c);color:#0a0a0a}
.txt h3{font-size:clamp(24px,2.7vw,48px);line-height:1;letter-spacing:-.03em}
.txt p{margin-top:.7em;font-size:clamp(15px,1.25vw,21px);line-height:1.35;text-wrap:pretty}
.txt a{display:inline-flex;align-items:center;min-height:44px;margin-top:auto;font-weight:700;text-underline-offset:4px}
.modes li:nth-child(4n+3) .txt,.modes li:nth-child(4n+4) .txt{order:-1}
.faq{display:grid;grid-template-columns:repeat(2,1fr);gap:48px 5vw;padding:0 2.4vw min(9vw,120px)}
.faq h3{font-size:24px;line-height:1.15}
.faq p{margin-top:10px;max-width:58ch;opacity:.86}
footer{display:flex;flex-wrap:wrap;gap:4px 28px;padding:20px 2.4vw 28px;border-top:1px solid #33332b;font-size:16px}
footer a{display:inline-flex;align-items:center;min-height:44px;text-underline-offset:4px}
@media(max-width:900px){
.name,.say{grid-column:span 4}.say{aspect-ratio:auto;gap:32px;padding:24px 20px}h1{font-size:43vw}.say p{font-size:28px}
.modes{grid-template-columns:1fr}.txt{aspect-ratio:auto;padding:16px}.txt p{font-size:15px}
.modes img{aspect-ratio:auto;min-height:50vw}
.modes li .txt,.modes li:nth-child(4n+3) .txt,.modes li:nth-child(4n+4) .txt{order:0}.modes li:nth-child(even) .txt{order:-1}
h2{padding:64px 20px 24px}.faq{grid-template-columns:1fr;gap:32px;padding:0 20px 64px}footer{padding:16px 20px 24px}}
${COOKIES}`;
const INK = ['#f1eec0', '#3aa1d8', '#ea4530', '#f1eec0', '#3aa1d8', '#ea4530', '#f1eec0', '#3aa1d8', '#ea4530', '#f1eec0'];
const head = (t) => `<!doctype html>
<html lang="${t.html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${t.desc}">
<link rel="canonical" href="${SITE}${t.path}">
<link rel="alternate" hreflang="pt-BR" href="${SITE}${t.pt}">
<link rel="alternate" hreflang="en" href="${SITE}${t.en}">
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
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Kata', url: SITE + '/', description: t.desc, image: SITE + '/icons/kata-link.jpg', applicationCategory: 'DesignApplication', operatingSystem: 'Web', inLanguage: ['pt-BR', 'en'], offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' }, author: { '@type': 'Person', name: 'Kenji Lambert', url: 'https://kenjilambert.com' } })}</script>
<style>${t.css || CSS}</style>
<!-- assets:importmap:start --><!-- assets:importmap:end -->
</head>
`;
const talk = (t) => `<section class="talk" id="contato">
<div><h2>${t.talk}</h2><div class="bug-home"></div><p>${t.talkSay}</p><a class="mail" href="${MAIL(t)}">kenjilambert@gmail.com</a></div>
<form class="write" novalidate hidden data-wait="${t.f.wait}" data-done="${t.f.done}" data-fail="${t.f.fail}" data-empty="${t.f.empty}" data-mail="${t.f.bad}">
<label>${t.f.name}<input name="name" maxlength="80" autocomplete="name"></label>
<label>${t.f.mail}<input name="mail" type="email" maxlength="160" autocomplete="email"></label>
<label>${t.f.msg}<textarea name="msg" maxlength="4000" required></textarea></label>
<label class="trap" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
<div class="send"><button class="btn">${t.f.go}</button><p class="note" role="status"></p></div>
</form>
</section>
`;
const foot = (t, bug) => `</main>${bug ? '\n<canvas class="mural end" data-shift="2" aria-hidden="true"></canvas>' : ''}
<footer><a href="https://kenjilambert.com">${t.by}</a><a href="${MAIL(t)}">${t.mail}</a></footer>
${bug ? '<canvas class="bug" aria-hidden="true"></canvas>\n' : ''}</div>
<script type="module" src="/sobre/pagina.js"></script>
${bug ? '<script type="module" src="/sobre/contato.js"></script>' : ''}
</body>
</html>
`;
const page = (t) => `${head(t)}<body>
<div class="wrap">
<header class="top">
<div class="name"><h1>Kata</h1></div>
<div class="say"><p>${t.lead}</p><div><a class="btn" href="/">${t.open}</a><a class="lang" href="${t.other[0]}" hreflang="${t.other[2]}" lang="${t.other[2]}">${t.other[1]}</a><a class="lang" href="${t.more.path}">${t.moreLink}</a></div></div>
</header>
<main>
<h2>${t.modes}</h2>
<ul class="modes">
${Object.entries(t.m).map(([id, [name, say]], i) => `<li><img src="/sobre/arte/${id}.webp" width="640" height="640" alt="${t.alt(name)}"${i > 1 ? ' loading="lazy"' : ''}><div class="txt" style="--c:${INK[i]}"><h3>${name}</h3><p>${say}</p><a href="/#${id}" aria-label="${t.go} ${name}">${t.go}</a></div></li>`).join('\n')}
</ul>
<h2>${t.ask}</h2>
<div class="faq">
${[...t.faq.slice(0, 3), t.dit, t.faq[3]].map(([q, a]) => `<section><h3>${q}</h3><p>${a}</p></section>`).join('\n')}
</div>
${foot(t)}`;
// a página que explica: de onde vem o nome, como funciona, o que fica guardado
const more = (t) => `${head({ ...t, ...t.more })}<body>
<div class="wrap">
<header class="intro">
<div><h1>${t.more.h}</h1><p>${t.more.lead}</p><nav><a class="btn" href="/">${t.open}</a><a class="lang" href="${t.path}">${t.more.ten}</a><a class="lang" href="${t.more.other[0]}" hreflang="${t.more.other[2]}" lang="${t.more.other[2]}">${t.more.other[1]}</a></nav></div>
<canvas class="mural" data-cols="3" aria-hidden="true"></canvas>
</header>
<main>
<p class="word">${t.more.name}</p>
<h2>${t.more.steps}</h2>
<ol class="steps">
${t.more.s.map(([a, b]) => `<li><canvas aria-hidden="true"></canvas><h3>${a}</h3><p>${b}</p></li>`).join('\n')}
</ol>
<p class="hint">${t.more.hint}</p>
<section class="play"><div><h2>${t.dit[0]}</h2><p>${t.dit[1]}</p><p>${t.dit[2]}</p></div><canvas aria-hidden="true"></canvas></section>
<h2>${t.more.keep}</h2>
<dl class="keep">
${t.more.k.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('\n')}
</dl>
<h2>${t.ask}</h2>
<div class="faq">
${t.faq.map(([q, a], i) => `<section style="--c:${['#ea4530', '#f1eec0', '#3aa1d8', '#f1eec0'][i]}"><h3>${q}</h3><p>${a}</p></section>`).join('\n')}
</div>
${talk(t)}${foot(t, true)}`;
const out = (path, html) => {
  const url = new URL(`..${path}`, import.meta.url);
  fs.mkdirSync(url, { recursive: true });
  fs.writeFileSync(new URL('index.html', url), html);
};
for (const t of Object.values(T)) {
  out(t.path, page({ ...t, css: LANDING, pt: T.pt.path, en: T.en.path }));
  out(t.more.path, more({ ...t, pt: T.pt.more.path, en: T.en.more.path }));
}
const alt = `<xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE}/sobre/"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}/en/"/>`;
fs.writeFileSync(new URL('../sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url><loc>${SITE}/</loc></url>
  <url><loc>${SITE}/sobre/</loc>${alt}</url>
  <url><loc>${SITE}/en/</loc>${alt}</url>
${[T.pt, T.en].map((t) => `  <url><loc>${SITE}${t.more.path}</loc><xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE}${T.pt.more.path}"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}${T.en.more.path}"/></url>`).join('\n')}
</urlset>
`);
