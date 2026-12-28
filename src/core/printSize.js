// Medida real de uma repetição: largura em centímetros e pontos por polegada.
// O PNG leva a medida gravada, e o SVG e o PDF saem no tamanho certo.
const KEY = 'kata.printSize';
export const PRINT_DPI = [72, 150, 300];
export const PRINT_CM = [1, 300];
export const MAX_LONG = 8192; // o que o navegador grava sem falhar

export function cleanPrint(p) {
  const cm = Number.isFinite(p?.cm) ? Math.min(PRINT_CM[1], Math.max(PRINT_CM[0], Math.round(p.cm * 10) / 10)) : 20;
  return { on: p?.on === true, cm, dpi: PRINT_DPI.includes(p?.dpi) ? p.dpi : 300 };
}
let saved = null;
try {
  saved = JSON.parse(localStorage.getItem(KEY));
} catch {
  /* sem armazenamento: vale só nesta visita */
}
export const print = cleanPrint(saved);
export function setPrint(patch) {
  Object.assign(print, cleanPrint({ ...print, ...patch }));
  try {
    localStorage.setItem(KEY, JSON.stringify(print));
  } catch {
    /* idem */
  }
}

/** { size: [largura, altura] em px, dpi: o que cabe de verdade, cut: passou do limite, high: altura em cm } */
export function printPixels(p, ratio) {
  const w = (p.cm * p.dpi) / 2.54;
  const h = w / ratio;
  const fit = Math.min(1, MAX_LONG / Math.max(w, h));
  return { size: [Math.max(1, Math.round(w * fit)), Math.max(1, Math.round(h * fit))], dpi: p.dpi * fit, cut: fit < 1, high: p.cm / ratio };
}

/** O mesmo SVG com largura e altura em centímetros. O desenho não muda: quem manda nele é o viewBox. */
export function svgInCm(svg, cm) {
  const head = svg.match(/<svg[^>]*>/)?.[0];
  const w = Number(head?.match(/\swidth="([\d.]+)"/)?.[1]);
  const h = Number(head?.match(/\sheight="([\d.]+)"/)?.[1]);
  if (!w || !h) return svg;
  let next = head.replace(/\swidth="[\d.]+"/, ` width="${+cm.toFixed(3)}cm"`).replace(/\sheight="[\d.]+"/, ` height="${+((cm * h) / w).toFixed(3)}cm"`);
  if (!/viewBox=/.test(head)) next = next.replace('<svg', `<svg viewBox="0 0 ${w} ${h}"`);
  return svg.replace(head, next);
}
