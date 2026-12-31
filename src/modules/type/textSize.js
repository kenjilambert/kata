// Tamanho do texto. Sem número escolhido, o texto cresce até caber na peça
// (size, em %). Com px, vale o número: a peça tem 1080 no lado menor, então o
// mesmo texto sai igual na tela, no celular e no arquivo exportado.
export const SIDE = 1080;
export const PX_MAX = 3000;
/** Quanto daria pra caber agora, em px: é o que o controle mostra no automático. */
export const auto = { px: 400, on: null };
/** full: a medida que cabe. em: quantos px de letra tem em 1 dessa medida. */
export function sized(o, full, side, em = 1) {
  if (side > 200 && full > 0) {
    const px = Math.round((full * em * SIDE * ((o.size || 100) / 100)) / side);
    if (px !== auto.px) {
      auto.px = px;
      auto.on?.();
    }
  }
  return o.px > 0 ? (o.px * side) / SIDE / em : full * (o.size / 100);
}
