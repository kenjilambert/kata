// As configurações do Studio: unidade, guides, snap, mouse e teclado. Ficam
// neste navegador e valem pra toda peça. Aqui também mora a conta das unidades.
const KEY = 'kata-studio-prefs';
export const UNITS = ['px', '%', 'mm', 'cm', 'in', 'pt'];
export const GUIDE_INKS = ['blue', 'red', 'cream', 'black'];
export const WHEELS = ['pan', 'zoom', 'layer'];
export const BACKS = ['dark', 'black', 'mid', 'light', 'own'];
export const SLOTS = ['dither', 'sort', 'melt', 'vhs', 'wave', 'mirror', 'grain', 'blur', 'slices'];
const DEF = {
  unit: 'px', dpi: 300,
  ruler: false, guides: true, lock: false, ink: 'blue', dash: false, thick: 1,
  snap: true, near: 8, toGuides: true, toEdges: true, toLayers: true,
  nudge: 1, big: 10, turn: 15, wheel: 'pan', pick: true, hud: true,
  outside: 25, back: 'dark', backInk: '#3aa1d8', wheelSlider: false, midi: false, endless: false,
  slots: SLOTS,
};
export const RANGES = { dpi: [36, 1200], thick: [1, 4], near: [2, 40], nudge: [0.1, 50], big: [2, 50], turn: [1, 90], outside: [0, 80] };
const LISTS = { unit: UNITS, ink: GUIDE_INKS, wheel: WHEELS, back: BACKS };
export function cleanPrefs(p, isFx = () => true) {
  const out = {};
  for (const [k, d] of Object.entries(DEF)) {
    const v = p?.[k];
    if (k === 'slots') out.slots = SLOTS.map((s, i) => (typeof v?.[i] === 'string' && (!v[i] || isFx(v[i])) ? v[i] : isFx(s) ? s : ''));
    else if (k === 'backInk') out[k] = /^#[0-9a-f]{6}$/i.test(v) ? v : d;
    else if (LISTS[k]) out[k] = LISTS[k].includes(v) ? v : d;
    else if (RANGES[k]) out[k] = Number.isFinite(v) ? Math.min(RANGES[k][1], Math.max(RANGES[k][0], v)) : d;
    else out[k] = typeof v === 'boolean' ? v : d;
  }
  return out;
}
export function createPrefs(isFx, onChange) {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY));
  } catch {}
  const P = cleanPrefs(raw, isFx);
  const save = (k) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(P));
    } catch {}
    onChange(k);
  };
  return {
    P,
    set: (k, v) => ((P[k] = cleanPrefs({ ...P, [k]: v }, isFx)[k]), save(k)),
    reset: () => (Object.assign(P, cleanPrefs({}, isFx)), save('all')),
  };
}

/** Pinta em volta da arte com o que a pessoa escolheu. */
export function paintBack(stage, P) {
  stage.dataset.back = P.back;
  stage.style.background = P.back === 'own' ? P.backInk : '';
}

// ---- unidades: a peça guarda fração (0 a 1); size é aquele lado em pixels ----
const PER_IN = { mm: 25.4, cm: 2.54, in: 1, pt: 72 };
export const toUnit = (frac, size, { unit, dpi }) => (unit === '%' ? frac * 100 : unit === 'px' ? frac * size : ((frac * size) / dpi) * PER_IN[unit]);
export const fromUnit = (v, size, { unit, dpi }) => (unit === '%' ? v / 100 : unit === 'px' ? v / size : ((v / PER_IN[unit]) * dpi) / size);
const DIGITS = { px: 0, '%': 1, mm: 1, cm: 2, in: 2, pt: 1 };
export const showUnit = (frac, size, p) => {
  const k = 10 ** DIGITS[p.unit];
  return String(Math.round(toUnit(frac, size, p) * k) / k + 0);
};
/** De quanto em quanto a ruler ganha número: `min` é a menor distância na tela. */
export function rulerStep(perUnit, min = 64) {
  const base = 10 ** Math.floor(Math.log10(min / perUnit));
  return [1, 2, 5, 10].map((k) => k * base).find((s) => s * perUnit >= min) || base * 10;
}
const round5 = (v) => Math.round(v * 1e5) / 1e5;
/** O desenho de colunas e linhas da peça: medidas em milésimos do lado menor. */
export const LAY = { cols: 0, gx: 20, mx: 0, rows: 0, gy: 20, my: 0 };
const LAY_MAX = { cols: 24, rows: 24, gx: 300, gy: 300, mx: 300, my: 300 };
export function layGuides(lay, [w, h]) {
  const short = Math.min(w, h);
  const [x, y] = [short / w / 1000, short / h / 1000];
  return {
    x: layoutLines({ n: lay.cols, gap: lay.gx * x, from: lay.mx * x, to: lay.mx * x }),
    y: layoutLines({ n: lay.rows, gap: lay.gy * y, from: lay.my * y, to: lay.my * y }),
  };
}
/** Troca só as guides que vieram do desenho; as que a pessoa puxou ficam. */
export function withLayout(gd, lay, size) {
  const made = layGuides(lay, size);
  const own = (k) => (gd?.[k] || []).filter((v) => !gd.made?.[k]?.includes(v));
  return cleanGuides({ x: [...own('x'), ...made.x], y: [...own('y'), ...made.y], made, lay });
}
/** Guides de colunas e linhas. Medidas em fração do lado; devolve as posições. */
export function layoutLines({ n, gap, from, to }) {
  const out = [];
  if (!n && (from || to)) out.push(from, 1 - to);
  // o gutter nunca come a coluna inteira: para quando ela fica fininha
  const space = Math.max(0, 1 - from - to);
  if (n > 1) gap = Math.min(gap, (space * 0.94) / (n - 1));
  const w = (space - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) out.push(from + i * (w + gap), from + i * (w + gap) + w);
  return [...new Set(out.map(round5))];
}
export const cleanGuides = (g) => {
  const side = (l) => (Array.isArray(l) ? [...new Set(l.filter((v) => Number.isFinite(v) && v >= -1 && v <= 2).map((v) => Math.round(v * 1e5) / 1e5))].slice(0, 100) : []);
  const [x, y] = [side(g?.x), side(g?.y)];
  if (!x.length && !y.length) return null;
  const lay = g.lay && Object.fromEntries(Object.entries(LAY).map(([k, d]) => [k, Number.isFinite(g.lay[k]) ? Math.round(Math.min(LAY_MAX[k], Math.max(0, g.lay[k]))) : d]));
  return lay && (lay.cols || lay.rows || lay.mx || lay.my) ? { x, y, lay, made: { x: side(g.made?.x), y: side(g.made?.y) } } : { x, y };
};
