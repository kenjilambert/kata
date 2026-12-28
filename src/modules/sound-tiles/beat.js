// A pancada do grave, lida direto da onda do som. As barras não servem pra
// isso: com a música alta elas encostam no topo e a batida some.
// Devolve uma função: recebe ~1000 amostras da onda e o tempo em segundos,
// devolve de 0 (silêncio entre batidas) a 1,15 (batida cheia).
export function createBeat(rate = 44100) {
  const a = 1 - Math.exp((-2 * Math.PI * 140) / rate); // só o que está abaixo de ~140 Hz
  let top = 0; // batida mais forte de agora há pouco
  let low = 0; // o que sobra entre as batidas
  let out = 0;
  let last = null;
  return (wave, t) => {
    const dt = last == null ? 0.03 : Math.min(0.2, Math.max(0.001, t - last));
    last = t;
    let y = wave[0] || 0;
    let sum = 0;
    for (let i = 0; i < wave.length; i++) {
      y += (wave[i] - y) * a;
      sum += y * y;
    }
    const v = Math.sqrt(sum / wave.length);
    top = Math.max(v, top * Math.exp(-dt / 4));
    low = v < low ? v : low + (v - low) * (1 - Math.exp(-dt / 1.5));
    // grave contínuo não é batida, e chiado baixinho também não
    const range = Math.max(top - low, top * 0.3, 0.004);
    const hit = Math.min(1, Math.max(0, (v - low) / range));
    // sobe na hora, desce em um décimo de segundo
    out = hit > out ? hit : out + (hit - out) * (1 - Math.exp(-dt / 0.09));
    return out * 1.15;
  };
}
