// Troca de modo: a tela de antes se dissolve em pontos no fundo do site, a
// nova monta escondida e aparece pelos mesmos pontos. Só acontece aqui, na
// troca de modo; dentro de cada aba nada usa esta mancha.

// Bayer 8x8
const BAYER = (() => {
  let m = [[0]];
  for (let k = 0; k < 3; k++) {
    const n = m.length;
    m = Array.from({ length: n * 2 }, (_, y) => Array.from({ length: n * 2 }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]));
  }
  return m.map((l) => l.map((v) => (v + 0.5) / 64));
})();
const DOT = 5; // lado de cada ponto
const SOFT = 0.6; // largura do pontilhado
const HIDE = 220; // ms pra cobrir
const SHOW = 320; // ms pra revelar
const INK = 0xff0a0a0a; // o preto do site

/** @param {() => HTMLElement} area  o que está sendo trocado */
export function createDitherCover(area) {
  const cv = document.createElement('canvas');
  cv.className = 'dither-cover';
  cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d');
  let hid = 0; // 0 a 1: quanto já cobriu
  let shown = 0; // 0 a 1: quanto já revelou
  let back = false; // de que lado vem
  let run = 0;

  function paint() {
    const w = cv.width;
    const h = cv.height;
    const im = g.createImageData(w, h);
    const px = new Uint32Array(im.data.buffer);
    for (let x = 0; x < w; x++) {
      const q = back ? x / w : 1 - x / w;
      const a = (hid * (1 + SOFT) - q) / SOFT;
      const b = (shown * (1 + SOFT) - q) / SOFT;
      for (let y = 0; y < h; y++) {
        const v = BAYER[y & 7][x & 7];
        if (a > v && b <= v) px[y * w + x] = INK;
      }
    }
    g.putImageData(im, 0, 0);
  }

  // anda até o fim; se o navegador parar de desenhar (aba em segundo plano),
  // o relógio termina no lugar dele: a troca nunca fica esperando
  function go(ms, step) {
    const id = ++run;
    const t0 = performance.now();
    return new Promise((done) => {
      const end = () => {
        clearTimeout(guard);
        if (id === run) (step(1), paint());
        done(id === run);
      };
      const guard = setTimeout(end, ms + 250);
      const frame = (t) => {
        if (id !== run) return end();
        const k = Math.min(1, Math.max(0, (t - t0) / ms));
        if (k >= 1) return end();
        step(k);
        paint();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  return {
    /** Cobre a tela atual. Resolve com tudo escondido. */
    async hide(toRight) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
      if (cv.isConnected) {
        // clicou de novo no meio da revelada: volta a cobrir de onde estava
        const from = shown;
        if (from) await go(HIDE * from, (k) => (shown = from * (1 - k)));
        return;
      }
      const r = area().getBoundingClientRect();
      // o rodapé não muda: fica de fora
      const foot = document.querySelector('.site-foot')?.getBoundingClientRect();
      const high = (foot?.height && foot.top > r.top ? Math.min(r.bottom, foot.top) : r.bottom) - r.top;
      Object.assign(cv.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${high}px` });
      cv.width = Math.ceil(r.width / DOT);
      cv.height = Math.ceil(high / DOT);
      back = !toRight;
      hid = shown = 0;
      document.body.append(cv);
      await go(HIDE, (k) => (hid = k));
    },
    /** Revela a tela nova. */
    async show() {
      if (!cv.isConnected) return;
      // dois quadros pra tela nova já estar desenhada
      await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 200))]);
      if (await go(SHOW, (k) => (shown = k))) cv.remove();
    },
  };
}
