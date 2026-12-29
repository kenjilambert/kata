// Um estilo por frame: quem fica com qual. Só conta, sem tela.
export const MAX_FRAMES = 180;
export const ORDERS = ['turn', 'mix', 'blocks'];
const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export { rng };
/**
 * @param {object} o
 * @param {number} o.n      quantos frames
 * @param {string[]} o.pool estilos no rodízio
 * @param {string} o.order  turn = um depois do outro; mix = sorteado, sem repetir o vizinho; blocks = o vídeo dividido em partes
 * @param {number} o.hold   quantos frames seguidos com o mesmo estilo
 * @param {Object<number,string>} o.fixed  escolhidos na mão: ganham de tudo
 * @param {boolean} o.vary  cada frame sai com os ajustes um pouco diferentes
 * @returns {{ id: string, seed: number }[]}
 */
export function planReel({ n, pool, order = 'turn', hold = 1, fixed = {}, vary = false, seed = 1 }) {
  const list = pool.length ? pool : ['raw'];
  const rnd = rng(seed * 7919);
  const steps = Math.ceil(n / Math.max(1, hold));
  const turn = [];
  for (let i = 0; i < steps; i++) {
    if (order === 'blocks') turn.push(list[Math.min(list.length - 1, Math.floor((i / steps) * list.length))]);
    else if (order === 'mix') {
      const free = list.length > 1 ? list.filter((x) => x !== turn[i - 1]) : list;
      turn.push(free[Math.floor(rnd() * free.length)]);
    } else turn.push(list[i % list.length]);
  }
  return Array.from({ length: n }, (_, i) => {
    const at = Math.floor(i / Math.max(1, hold));
    return { id: fixed[i] || turn[at], seed: vary ? seed * 1000 + i + 1 : 0 };
  });
}
/** As cores do tema trocando de lugar: a mesma paleta, outro fundo. */
export function turnPalette({ bg, colors }, k) {
  const all = [bg, ...colors];
  const i = ((k % all.length) + all.length) % all.length;
  const out = [...all.slice(i), ...all.slice(0, i)];
  return { bg: out[0], colors: out.slice(1) };
}
