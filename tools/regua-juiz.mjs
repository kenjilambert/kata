// O juiz da régua: recebe o que mudou na imagem em cada quarto do slider e diz
// o que a pessoa acharia errado. Separado pra ser testado sem navegador.
export const diff = (a, b) => {
  if (a.key !== b.key || a.ch !== b.ch) return 100;
  let s = 0;
  for (let i = 0; i < a.px.length; i++) s += Math.abs(a.px[i] - b.px[i]);
  return (s / a.px.length / 255) * 100;
};

// O que parece defeito e não é. Cada linha diz por quê: sem motivo, não entra.
export const OK = [
  [/Outra divisão/, /UNIDADE/, 'é um sorteio, o número não mede nada'],
  [/Quantas tintas/, /RESUMO|IMAGEM|PONTA/, 'a imagem pode ter menos cores do que o número pedido'],
  [/Fundo transparente/, /IMAGEM/, 'só vale no arquivo que sai'],
  [/Texto editável no SVG|Medida exata em cm|Largura de uma repetição/, /IMAGEM/, 'só vale no arquivo que sai'],
  [/Tamanho do pincel|\/Pincel$|\/Borracha$/, /IMAGEM/, 'aparece quando a pessoa pinta'],
  [/Lente no mouse|Lente no dedo|Ponto de vista|Inclinação|Profundidade|Explodir ao clicar|Girar com o mouse/, /IMAGEM/, 'aparece com o mouse em cima da imagem'],
  [/Cubinhos de dentro/, /IMAGEM/, 'aparece com a peça aberta'],
  [/Quantas cores a mais/, /IMAGEM/, 'vale no botão de gerar a paleta'],
  [/Usar minha paleta/, /IMAGEM/, 'a paleta já era a da pessoa'],
  [/Efeitos não mexem no título/, /IMAGEM/, 'só há o que proteger com efeito ligado'],
  [/Letra a letra/, /IMAGEM/, 'abre a edição de cada letra'],
  [/Centro só deste efeito/, /IMAGEM/, 'nasce no centro que já valia: muda ao arrastar'],
  [/Cor escolhida na camada/, /IMAGEM/, 'só aparece em camada colorida, e a capa pode ser cinza'],
  [/Poeira e riscos/, /IMAGEM/, 'pó fino: some na foto pequena da régua, e na tela aparece'],
  [/Grid\/Densidade|Cor atrás das formas/, /MORT/, 'cada peça entra por sorteio: com 9 peças anda em degraus'],
  [/Quantos valores ganham ícone/, /MORT/, 'depende de onde caem os maiores valores'],
  [/Grid\/Resolução/, /VOLTA/, 'vídeo e som continuam tocando: o quadro já é outro'],
  [/Contraste com o fundo/, /MORT|SALTO/, 'é um limite: muda quando uma cor deixa de passar'],
  [/Tempo parado/, /MORT|VOLTA|IMAGEM/, 'é tempo, não desenho'],
  [/Tracking|Peso$/, /UNIDADE/, 'número que todo programa de texto usa sem unidade'],
  [/por linha|no lado maior|por faixa|Quant[oa]s|Número de/i, /UNIDADE/, 'é contagem'],
];
/** Tira o que tem motivo conhecido pra ser assim. */
export const excuse = (key, list) => list.filter((v) => !OK.some(([name, what]) => name.test(key) && what.test(v)));

const pct = (v) => Math.round(v * 100) + '%';
export function judge({ name, info, noise, moves, whole, back, says, jump = 0, moving = false }) {
  const out = [], floor = noise * 1.6 + 0.04;
  if (says.some((s) => s.gone)) return ['SOME enquanto mexe'];
  if (Math.abs(jump) > 1) out.push(`PAINEL ANDA ${jump}px`);
  if (new Set(says.map((s) => s.txt)).size < 2) out.push('O NÚMERO NÃO MUDA');
  // o resumo ao lado do título mostrava o valor e parou de acompanhar
  if (says.some((s) => s.note && s.note === s.txt) && says.some((s) => s.note && s.note !== s.txt)) out.push('RESUMO DO TÍTULO FICA VELHO');
  const sum = moves.reduce((a, b) => a + Math.max(0, b - floor), 0);
  // na aba de animar a peça anda sozinha: a imagem não serve de prova
  if (moving) return out;
  if (whole <= floor || !sum) out.push('NÃO MUDA A IMAGEM');
  // mudança pequena demais na foto inteira (poeira, borda escura): não dá pra
  // dizer em que pedaço da barra ela acontece
  else if (!info.blocks && sum >= 0.8) {
    const share = moves.map((m) => Math.max(0, m - floor) / sum);
    if (share[3] < 0.01) out.push(share[2] < 0.015 ? 'METADE FINAL MORTA' : 'FIM MORTO');
    if (share[0] < 0.004 && moves[0] < 0.05) out.push(share[1] < 0.01 ? 'METADE INICIAL MORTA' : 'COMEÇO MORTO');
    const top = Math.max(...share);
    if (top > 0.93) out.push(`SALTO: ${pct(top)} da mudança num quarto só`);
  }
  if (back > floor + 0.35) out.push(`NÃO VOLTA (${back.toFixed(1)})`);
  const slow = Math.max(...says.map((s) => s.ms || 0));
  if (slow > 250) out.push(`LENTO ${Math.round(slow)} ms`);
  if (/^(ângulo|rotação|giro)\b/i.test(name) && !info.blocks && !info.dial && info.max <= 360 && /°/.test(info.txt || '')) out.push('ÂNGULO EM RÉGUA');
  if (info.max - info.min > 40 && /^[-−]?\d+([.,]\d+)?$/.test(info.txt || '')) out.push('SEM UNIDADE');
  // tamanho que nasce colado no mínimo: não dá pra deixar miúdo
  if (/px$/.test(says[0].txt || '') && parseFloat(says[0].txt) >= 2 && info.def < 0.13) out.push(`MÍNIMO ALTO: começa em ${says[0].txt}`);
  return out;
}

export function judgeSwitch({ noise, moving, change, back, before, after, end }) {
  const out = [], floor = noise * 1.6 + 0.02;
  if (after?.miss || end?.miss) return ['COBERTA: não dá pra clicar nela'];
  if (!after || !end) return ['CHAVE SOME ao clicar'];
  if (after.on === before.on) out.push('CHAVE NÃO VIRA');
  if (Math.abs(after.jump) > 1) out.push(`PAINEL ANDA ${after.jump}px ao ligar`);
  if (Math.abs(end.jump) > 1) out.push(`PAINEL ANDA ${end.jump}px ao desligar`);
  if (moving) return out;
  if (change <= floor) out.push('LIGAR NÃO MUDA A IMAGEM');
  if (back > floor + 0.35) out.push(`DESLIGAR NÃO VOLTA (${back.toFixed(1)})`);
  return out;
}
