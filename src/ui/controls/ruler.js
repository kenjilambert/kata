// A régua dos controles: um risquinho a cada passo redondo, um maior de tantos
// em tantos. O desenho é o mesmo pro slider e pra barra de duas pontas.
const NS = 'http://www.w3.org/2000/svg';
const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];

/** De quanto em quanto vai um risco: redondo, múltiplo do passo, no máximo uns 40 na largura. */
export function tickOf(min, max, step, most = 40) {
  const span = max - min;
  for (const e of [0.001, 0.01, 0.1, 1]) for (const n of NICE) {
    const t = n * e;
    if (t + 1e-9 < step || Math.abs(t / step - Math.round(t / step)) > 1e-6) continue;
    if (span / t <= most) return t;
  }
  return Math.max(step, span / 20);
}

/** Onde cai cada risco: [posição de 0 a 1, é dos maiores]. `ratio` leva o valor à posição. */
export function ticksOf({ min, max, step, ratio, soft }) {
  const out = [];
  if (!(max > min)) return out;
  const t = soft ? tickOf(min, max, step, 20) : tickOf(min, max, step);
  const big = t * 5;
  const put = (v, on) => out.push([ratio(v), on]);
  for (let v = Math.ceil(min / t - 1e-6) * t; v <= max + 1e-6; v += t) put(v, Math.abs(v / big - Math.round(v / big)) < 1e-6);
  // a faixa comprida abre no começo: ali cabem os riscos menores
  const small = [t / 5, t / 2].find((x) => x + 1e-9 >= step && Math.abs(x / step - Math.round(x / step)) < 1e-6);
  if (soft && small) for (const s of [1, -1]) for (let v = small; v < t * 2 - 1e-6; v += small) if (Math.abs(v - t) > 1e-6 && s * v >= min && s * v <= max) put(s * v, false);
  return out;
}

/** Os riscos em SVG, esticados na largura do trilho sem engrossar. */
export function rulerSvg(ticks) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 20');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (const big of [false, true]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ticks.filter((t) => t[1] === big).map((t) => `M${(t[0] * 1000).toFixed(1)} ${big ? 3 : 7}V${big ? 17 : 13}`).join(''));
    p.setAttribute('class', big ? 'is-big' : '');
    svg.append(p);
  }
  return svg;
}
