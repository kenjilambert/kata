// A Sorte não entrega imagem apagada: olha o que saiu na tela e, se quase não
// dá pra ver nada, sorteia de novo.
const W = 96;
const H = 60;
let probe = null;

/** Quanto da imagem se destaca do fundo dela, de 0 a 1 (RGBA em fila). */
export function presence(d) {
  const n = d.length / 4;
  if (!n) return 0;
  // o fundo é o tom que mais aparece
  const bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    bins.set(k, (bins.get(k) || 0) + 1);
  }
  const [top] = [...bins].sort((a, b) => b[1] - a[1])[0];
  const b = [(top >> 8) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8];
  let seen = 0;
  for (let i = 0; i < d.length; i += 4) {
    const far = Math.abs(d[i] - b[0]) * 0.3 + Math.abs(d[i + 1] - b[1]) * 0.55 + Math.abs(d[i + 2] - b[2]) * 0.15;
    if (far > 42) seen++;
  }
  return seen / n;
}
export function canvasPresence(canvas) {
  if (!canvas?.width) return 1;
  try {
    probe ||= Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    // ponto a ponto: reduzir misturando os pontos faria um dither virar cinza liso
    probe.imageSmoothingEnabled = false;
    probe.fillStyle = '#0a0a0a';
    probe.fillRect(0, 0, W, H);
    probe.drawImage(canvas, 0, 0, W, H);
    return presence(probe.getImageData(0, 0, W, H).data);
  } catch {
    return 1;
  }
}

const frame = () => new Promise((r) => requestAnimationFrame(r));
/**
 * Sorteia até aparecer. roll muda a peça e manda desenhar; canvas devolve o
 * que está na tela. ok() diz se ninguém mexeu em outra coisa no meio.
 */
export async function rollUntilSeen({ roll, canvas, ok = () => true, tries = 5, least = 0.07, settle = 0 }) {
  for (let i = 0; i < tries; i++) {
    roll();
    if (i === tries - 1 || document.hidden) return;
    const t0 = performance.now();
    await frame();
    await frame();
    await frame();
    // aparelho no limite: fica com esta, sortear de novo só pioraria
    if (performance.now() - t0 > 450) return;
    // quem desenha fora da página (ou começa entrando em cena) leva um tico
    if (settle) await new Promise((r) => setTimeout(r, settle));
    if (!ok() || canvasPresence(canvas()) >= least) return;
  }
}
