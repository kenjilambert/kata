// O relógio do vídeo em loop: o último quadro encosta no primeiro sem que o
// movimento acelere em nenhum pedaço.
//
//   faixas (linear, radial, ondas…): andam um número inteiro de voltas
//   o que só balança, ou anda devagar demais pra completar a volta: vai e volta
//   manchas em velocidade normal: o fim funde com o começo
const ROUND = ['linear', 'circle', 'waves', 'spiral', 'flower'];
const RATE = 0.35 / 2; // voltas por segundo de tempo do desenho (formAt)

/** Quantas voltas inteiras cabem em `turns`; 0 = nenhuma sem mudar demais o ritmo. */
export function wholeTurns(turns) {
  const n = Math.round(turns);
  return n && turns / n > 0.7 && turns / n < 1.45 ? n : 0;
}
/** De 0 a 1 e de volta a 0, em ritmo quase constante, sem quina na virada. */
export function sway(x) {
  const soft = 0.985;
  return 0.5 - Math.asin(soft * Math.cos(2 * Math.PI * x)) / (2 * Math.asin(soft));
}

/** → at(rt) = { time, blend } pro pintor, com rt de 0 a `seconds`. */
export function loopClock({ form, speed }, t0, seconds) {
  const run = speed * seconds;
  const there = (rt) => t0 + (sway(rt / seconds) * run) / 2;
  if (form === 'bars') {
    return (rt) => ({
      time: there(rt),
      blend: { turn: (pace) => {
        const n = wholeTurns(run * pace);
        return t0 * pace + (n ? (n * rt) / seconds : (sway(rt / seconds) * run * pace) / 2);
      } },
    });
  }
  const n = ROUND.includes(form) && wholeTurns(run * RATE);
  if (n) return (rt) => ({ time: there(rt), blend: { main: t0 + ((rt / seconds) * n) / RATE } });
  if (speed < 0.7 || !['cloud', 'blocks'].includes(form)) return (rt) => ({ time: there(rt), blend: null });
  const fade = Math.min(1.5, seconds / 3);
  return (rt) => {
    const x = (rt - (seconds - fade)) / fade;
    return { time: t0 + rt * speed, blend: x > 0 ? { time: t0 + (rt - seconds) * speed, k: x * x * (3 - 2 * x) } : null };
  };
}
