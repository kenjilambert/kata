// O que a pessoa escolheu pra interface do Kata: vale em todas as abas e fica
// neste navegador. As medidas, guides e teclas do Studio moram em
// modules/studio/prefs.js; a janela que junta tudo é a ui/settings.js.
const KEY = 'kata-interface';
export const UI_DEF = { clear: 30, blur: 24, cursor: true, moves: true, first: 'grid-icons' };
export const UI_RANGES = { clear: [0, 80], blur: [0, 60] };
export function cleanUi(p) {
  const out = {};
  for (const [k, d] of Object.entries(UI_DEF)) {
    const v = p?.[k];
    if (UI_RANGES[k]) out[k] = Number.isFinite(v) ? Math.min(UI_RANGES[k][1], Math.max(UI_RANGES[k][0], Math.round(v))) : d;
    else if (k === 'first') out[k] = typeof v === 'string' && /^[a-z0-9-]{2,20}$/.test(v) ? v : d;
    else out[k] = typeof v === 'boolean' ? v : d;
  }
  return out;
}
let raw = null;
try {
  raw = JSON.parse(localStorage.getItem(KEY));
} catch {}
export const UI = cleanUi(raw);

/** Sem animação na interface: escolha da pessoa aqui ou no sistema dela. */
export const isCalm = () => !UI.moves || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function paintUi() {
  const root = document.documentElement;
  const mix = (n) => `color-mix(in srgb, var(--bg) ${Math.max(0, Math.round(n))}%, transparent)`;
  // no valor de fábrica quem manda é o CSS (e o que o sistema pede)
  const own = UI.clear !== UI_DEF.clear || UI.blur !== UI_DEF.blur;
  const put = (k, v) => (own ? root.style.setProperty(k, v) : root.style.removeProperty(k));
  put('--glass', mix(100 - UI.clear));
  put('--glass-in', mix(100 - UI.clear * 1.8));
  put('--glass-fx', UI.blur ? `blur(${UI.blur}px) saturate(1.6)` : 'none');
  root.classList.toggle('is-calm', !UI.moves);
  // a setinha do Kata só some de vez: a do sistema volta no lugar dela
  root.classList.toggle('no-own-cursor', !UI.cursor);
  root.classList.toggle('custom-cursor-active', UI.cursor && !!document.querySelector('.custom-cursor'));
}
export function setUi(k, v) {
  UI[k] = cleanUi({ ...UI, [k]: v })[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(UI));
  } catch {}
  paintUi();
}
export function resetUi() {
  Object.assign(UI, UI_DEF);
  try {
    localStorage.removeItem(KEY);
  } catch {}
  paintUi();
}
