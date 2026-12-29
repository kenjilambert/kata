const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// mistura em OKLab: vermelho com azul passa por roxo vivo, não por cinza
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
// wash: a mesma conta com o amarelo fraco, sai um degradê lavado, meio pastel
const toLab = (h, wash) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, wash ? 0.0259040371 * l + 0.4072456426 * m - 0.4326 * s - 0.0001 : 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
export function blend(a, b, t, wash = false) {
  const [A, B] = [toLab(a, wash), toLab(b, wash)];
  const [L, p, q] = A.map((v, i) => v + (B[i] - v) * t);
  const [l, m, s] = [L + 0.3963377774 * p + 0.2158037573 * q, L - 0.1055613458 * p - 0.0638541728 * q, L - 0.0894841775 * p - 1.291485548 * q].map((v) => v ** 3);
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => clamp(Math.round(gam(Math.max(0, v)) * 255), 0, 255).toString(16).padStart(2, '0')).join('');
}
