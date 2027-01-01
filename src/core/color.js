export function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const hue = ((h % 360) + 360) % 360;
  const k = (n) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (n) => Math.round(255 * f(n)).toString(16).padStart(2, '0');
  return `#${toHex(0)}${toHex(8)}${toHex(4)}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// amount > 0 clareia (interpola a luminosidade em direção a 100), amount < 0
// escurece (interpola em direção a 0) — usado pelo degradê interno de cada
// forma (2º stop = a mesma cor da célula, só que clareada/escurecida).
export function lightenDarkenHex(hex, amount) {
  const { h, s, l } = hexToHsl(hex);
  const target = amount >= 0 ? l + (100 - l) * amount : l + l * amount;
  return hslToHex(h, s, clamp(target, 0, 100));
}

// Distribui matizes ao redor da roda de cores usando o ângulo dourado
// (137.508°) a partir da cor base — evita que as cores geradas fiquem
// agrupadas perto umas das outras, mesmo pra contagens pequenas ou grandes.
// Saturação/luminosidade recebem uma variação determinística por índice
// (não aleatória) pra não ficar tudo com o mesmo "peso" visual.
const GOLDEN_ANGLE = 137.508;

// OKLCH: passos iguais parecem iguais ao olho, o que HSL não garante.
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export function hexToOklch(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => toLin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}
export function oklchToHex(L, C, H) {
  const a = (H * Math.PI) / 180;
  const rgb = (c) => {
    const [A, B] = [c * Math.cos(a), c * Math.sin(a)];
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  };
  // cor que a tela não mostra perde saturação até caber, sem trocar de matiz
  let lo = 0;
  let hi = C;
  const fits = (v) => v.every((x) => x > -0.0005 && x < 1.0005);
  if (fits(rgb(C))) lo = C;
  else for (let i = 0; i < 18; i++) fits(rgb((lo + hi) / 2)) ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2);
  return '#' + rgb(lo).map((v) => Math.round(255 * clamp(toGam(Math.max(0, v)), 0, 1)).toString(16).padStart(2, '0')).join('');
}
// ângulos na roda de cores, a partir da cor base
const WHEEL = { near: [0, 28, -28, 56, -56], against: [0, 180], split: [0, 150, 210], trio: [0, 120, 240], four: [0, 90, 180, 270], one: [0] };
export const HARMONIES = ['mix', ...Object.keys(WHEEL)];
/** A cor base e mais N que combinam, pelo jeito escolhido. */
export function harmonize(baseHex, more, kind = 'mix') {
  const turns = WHEEL[kind];
  if (!turns) return generateHarmoniousPalette(baseHex, more);
  const base = hexToOklch(baseHex);
  const colors = [{ color: baseHex, weight: 1 }];
  const used = new Set([baseHex.toLowerCase()]);
  // clara e escura se alternam: sem contraste de luz a arte fica chapada
  const steps = [0.24, -0.2, 0.36, -0.3, 0.12, -0.1, 0.44, -0.4];
  for (let i = 1; i <= more; i++) {
    const at = i % turns.length;
    const lap = Math.floor(i / turns.length);
    let l = clamp(base.l + (kind === 'one' ? steps[(i - 1) % 8] : lap || kind === 'near' ? steps[(i - 1) % 8] * 0.9 : 0.08 * (i % 2 ? 1 : -1)), 0.2, 0.95);
    let hex = '';
    for (let k = 0; k < 12; k++) {
      hex = oklchToHex(l, Math.max(kind === 'one' ? base.c * 0.75 : 0.09, base.c * (lap ? 0.8 : 1)), base.h + turns[at]);
      if (!used.has(hex)) break;
      l = l > 0.6 ? l - 0.09 : l + 0.09;
    }
    used.add(hex);
    colors.push({ color: hex, weight: 1 });
  }
  return colors;
}

export function generateHarmoniousPalette(baseHex, additionalCount) {
  const { h, s, l } = hexToHsl(baseHex);
  const colors = [{ color: baseHex, weight: 1 }];
  for (let i = 1; i <= additionalCount; i++) {
    const hue = h + GOLDEN_ANGLE * i;
    const sat = clamp(s + (((i * 37) % 21) - 10), 35, 90);
    const light = clamp(l + (((i * 53) % 41) - 20), 22, 82);
    colors.push({ color: hslToHex(hue, sat, light), weight: 1 });
  }
  return colors;
}

// Aceita "#rgb" ou "#rrggbb" (com ou sem '#') e devolve os 3 canais em 0..255,
// ou null se a string não for um hex reconhecível — quem chama decide o que
// fazer (as regras de cor do gerador, por ex., simplesmente pulam a checagem
// em vez de quebrar a geração por causa de uma cor malformada).
function parseHexRgb(hex) {
  if (typeof hex !== 'string') return null;
  let s = hex.trim();
  if (s.startsWith('#')) s = s.slice(1);
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  if (s.length !== 6 || /[^0-9a-fA-F]/.test(s)) return null;
  const n = parseInt(s, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

// sRGB (com a curva gamma) → linear, canal por canal — a fórmula exata da
// WCAG 2.x, não a aproximação por potência 2.2.
function srgbChannelToLinear(v8) {
  const v = v8 / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

// Luminância relativa WCAG 2.x (0 = preto, 1 = branco). Base do contrastRatio
// abaixo e reaproveitável por quem quiser ordenar cores por "claridade" de
// verdade (a L do HSL de hexToHsl não é perceptual — #0000ff e #ffff00 têm
// a mesma L=50 mas luminâncias 0.07 e 0.93).
export function relativeLuminance(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return NaN;
  return 0.2126 * srgbChannelToLinear(rgb.r) + 0.7152 * srgbChannelToLinear(rgb.g) + 0.0722 * srgbChannelToLinear(rgb.b);
}

// Razão de contraste WCAG 2.x: 1 (cores idênticas) a 21 (#000 vs #fff).
// Simétrica — a ordem dos argumentos não importa. Devolve NaN se alguma das
// cores não for hex válido.
export function contrastRatio(hexA, hexB) {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  if (Number.isNaN(la) || Number.isNaN(lb)) return NaN;
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** A cor do papel em 0 a 1 quando ele é claro (o brilho vira tinta), ou null quando é escuro. */
export const dayOf = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') && relativeLuminance(hex) > 0.4 ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) : null);

/** A tinta, ou a clara/escura do Kata quando ela some no fundo (preto no preto). */
export const inkOn = (ink, bg) => (contrastRatio(ink, bg) < 1.5 ? (relativeLuminance(bg) > 0.4 ? '#0a0a0a' : '#f1eec0') : ink);
