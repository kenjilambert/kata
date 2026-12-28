// De uma cor pra outra sem inventar cor no meio: cada casa fica com uma das duas
// vizinhas, e o ponto decide quantas de cada. É o dither do Kata, só com as
// cores do tema (a mistura de azul com vermelho dava um roxo que não é de ninguém).
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** O índice da cor desta casa. t: 0 a 1 no degradê de n cores. */
export function stopAt(t, n, c, r) {
  if (n < 2) return 0;
  const s = Math.min(1, Math.max(0, t)) * (n - 1);
  const i = Math.min(n - 2, Math.floor(s));
  return s - i > (ORDER[(r & 3) * 4 + (c & 3)] + 0.5) / 16 ? i + 1 : i;
}
