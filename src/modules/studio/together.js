// No celular cada aba do painel mostra um assunto. Sombra é distância, altura e
// lado da luz de uma vez, nunca uma aba por slider.
import { FX } from './effects.js';
import { getLang, langNow, say } from '../../core/i18n.js';

// só daquele efeito: nomes em pt, separados por |
const OWN = {
  papers: [['Sombra', 'Shadow', 'Sombra|Altura|De onde vem a luz']],
  shade: [['Relevo', 'Relief', 'Altura do relevo|Tamanho do detalhe'], ['Sombra', 'Shadow', 'Sombra projetada|Tamanho da sombra|De onde vem a luz|Altura da luz'], ['Luz', 'Light', 'Força da luz|Luz ambiente|Brilho|Specular|Voltas da luz']],
  penrose: [['Relevo', 'Relief', 'Parece cubo|De onde vem a luz|Variação do tom']],
  toy: [['Pino', 'Stud', 'Pino|Tamanho do pino|Altura do pino'], ['Luz', 'Light', 'De onde vem a luz|Brilho do plástico|Claro fica mais alto']],
  emboss: [['Relevo', 'Relief', 'Força|Espessura|De onde vem a luz']],
  lic: [['Relevo', 'Relief', 'Tinta em relevo|De onde vem a luz']],
  land: [['Sol', 'Sun', 'Tamanho do sol|Lado do sol|Altura do sol'], ['Morros', 'Hills', 'Quantos morros|Altura dos morros|Largura dos morros|Desenho do morro|Recorte']],
  bands: ['Pretos', 'Escuros', 'Médios', 'Claros', 'Brancos'].map((x, i) => [x, ['Blacks', 'Darks', 'Mids', 'Lights', 'Whites'][i], `Forma: ${x.toLowerCase()}|${x}: tamanho|${x} vão até`]),
  place: [['Posição', 'Position', 'Lado|Altura']],
  photo: [['Posição', 'Position', 'Lado|Altura']],
  map: [['Posição', 'Position', 'Lado|Altura']],
  join: [['Posição', 'Position', 'Lado|Altura']],
  mask: [['Posição', 'Position', 'Lado|Altura']],
  surface: [['Primeira', 'First', 'Textura|Quanto cobre|Tamanho|Ângulo'], ['Desgaste', 'Wear', 'Torto|Grão na borda|Falhas|Tamanho do pixel']],
  press: [['Borda', 'Edges', 'Borda torta|Tamanho do tremido|Cantos moles|Tinta engorda'], ['Desgaste', 'Wear', 'Falhas na tinta|Sujeira no papel']],
  rails: [['Posição', 'Position', 'Lado|Altura'], ['Ondula', 'Sway', 'Ondula|Tamanho da onda'], ['Contorno', 'Outline', 'Espessura|Só o contorno|Borda macia'], ['Luz', 'Light', 'Luz no miolo|Glow'], ['Curva', 'Curve', 'Abertura|Curva|Largura da ponta|Torção'], ['Corrida', 'Run', 'Voltas do degradê|Comprimento do degradê|Uma diferente da outra|Passa e some']],
  flip: [['Luz', 'Light', 'Luz nos discos|De onde vem a luz'], ['Virada', 'Flip', 'Viradas no loop|Como a virada passa|Discos no meio do giro'], ['Tom', 'Tone', 'O que acende|Dither|Tons pelo giro'], ['Disco', 'Disc', 'Disco|Tamanho do disco|Quanto o disco enche']],
  flap: [['Troca', 'Change', 'Trocas no loop|Como a troca passa|Placas erradas|Placas caindo'], ['Placa', 'Flap', 'Tamanho da placa|Altura da placa|Espaço entre placas|Canto redondo|Sombra da placa']],
  tilt: [['Peça', 'Tile', 'Peça|Tamanho da peça|Material|Espaço'], ['Sombra', 'Shadow', 'Sombra|De onde vem a luz'], ['Inclinação', 'Tilt', 'Quanto inclina|Onda passando|Peça desregulada|Contraste']],
  blades: [['Pás', 'Blades', 'Pás|LEDs por pá|Fatias por volta|Pá aparecendo|Posição da pá'], ['Giro', 'Spin', 'Voltas no loop|Rastro some|Fora de sincronia']],
  lenti: [['Lente', 'Lens', 'Largura da lente|Força da lente|Ângulo|Brilho do plástico|Aberração cromática'], ['Olhar', 'View', 'De onde você olha|Balança no loop|Profundidade|Troca seca']],
  disc: [['Linhas', 'Lines', 'Linhas|Curva das linhas|Ângulo'], ['Sinal', 'Signal', 'Imagem escorrega|Faixa passando|Chiado'], ['Lâmpada', 'Lamp', 'Força da lâmpada|Luz engorda a linha']],
  laser: [['Projetor', 'Projector', 'Feixes na fumaça|Lado do projetor|Altura do projetor|Fumaça'], ['Linha', 'Line', 'Quantas curvas|Detalhe|Espessura|Linha tremendo|Espelho varrendo']],
  drones: [['Luz', 'Light', 'Tamanho da luz|Glow|Pisca'], ['Céu', 'Sky', 'Céu|Reflexo na água'], ['Drones', 'Drones', 'Distância entre drones|Quantos drones|Onde eles param|Uns mais longe|Balança no ar']],
  glyphs: [['Símbolos', 'Symbols', 'Símbolos|Tamanho do símbolo|Quantos na largura']],
};
const SETS = [
  ['Modulação', 'Modulation', /modula/i],
  ['Segunda', 'Second', /segunda/i],
  ['Posição', 'Position', /^(lado|posição [xy]|offset [xy]|foto: posição [xy]|câmera [xy])$/i],
  ['Rotação', 'Rotation', /^rotação [xyz]$/i],
  ['Entrada', 'From', /^from /i], ['Saída', 'To', /^to (min|max)$/i],
  ['Threshold', 'Threshold', /^threshold (mínimo|máximo)$/i],
  ['Sombra', 'Shadow', /\bsombra\b/i],
  ['Glow', 'Glow', /\bglow\b/i], ['Halo', 'Halo', /\bhalo\b/i], ['Ghosting', 'Ghosting', /ghosting/i],
  ['Reflexos', 'Reflections', /reflexos?/i], ['Anel', 'Ring', /\banel\b/i], ['Scan', 'Scan', /\bscan\b/i],
  ['Profundidade', 'Depth', /profundidade/i], ['Rastro', 'Trail', /\brastros?\b/i],
  ['Rótulo', 'Label', /rótulo/i], ['Caixas', 'Boxes', /\bcaixas?\b/i], ['Marcas', 'Markers', /\bmarcas?\b|coordenadas/i],
  ['Luz', 'Light', /^(?!s[óo] |usa só).*\bluz\b|^specular$/i],
  ['Relevo', 'Relief', /relevo/i], ['Contorno', 'Outline', /contorno/i], ['Grão', 'Grain', /grão/i],
  ['Pente', 'Comb', /pente|puxão|dentes/i], ['Pingos', 'Drops', /pingos?/i],
  ['Dither', 'Dither', /^(dither|tamanho do ponto|mistura no dither)$/i],
  ['Cores', 'Colors', /^(cor|cores|quantas cores|troca de cores|tons por cor|tom de cada peça|cores do tema|cor da foto|cores da foto)$/i],
  ['Flip', 'Flip', /^flip /i],
  ['Cor final', 'Final color', /( final)$/i], ['Geral', 'Overall', /( geral)$/i],
];

const kept = new Map();
/** nome do ajuste na língua aberta → nome da aba onde ele mora com os parentes. */
export function together(id) {
  // as contas são no texto do código; quem lê recebe na língua aberta
  const lang = getLang() === 'en' ? 1 : 0;
  const key = id + langNow();
  if (kept.has(key)) return kept.get(key);
  const ps = FX[id].p.filter((p) => p.n);
  const home = new Map();
  const put = (name, list) => {
    const free = list.filter((p) => !home.has(p.n[lang]));
    if (free.length > 1) for (const p of free) home.set(p.n[lang], name);
  };
  for (const [pt, en, names] of OWN[id] || []) put([pt, en][lang], ps.filter((p) => names.split('|').includes(p.n[0])));
  // "Vermelhos: hue" mora em Vermelhos
  const heads = new Map();
  for (const p of ps) {
    const at = p.n[lang].indexOf(': ');
    if (at > 0 && !/^(segunda|foto)$/i.test(p.n[0].split(':')[0])) heads.set(p.n[lang].slice(0, at), [...(heads.get(p.n[lang].slice(0, at)) || []), p]);
  }
  for (const [name, list] of heads) put(name, list);
  for (const p of ps) {
    const c = p.n[0].match(/^(?:Posição da cor|Cor) (\d)$/);
    if (c) home.set(p.n[lang], `${['Cor', 'Color'][lang]} ${c[1]}`);
  }
  for (const [pt, en, re] of SETS) put([pt, en][lang], ps.filter((p) => re.test(p.n[0])));
  const seen = new Map([...home].map(([k, v]) => [say(k), say(v)]));
  kept.set(key, seen);
  return seen;
}
