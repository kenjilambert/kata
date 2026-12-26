// Lê uma paleta de fora: link do Coolors, do Color Hunt, ou qualquer texto com
// códigos de cor (CSS, lista do Figma, Tailwind). Nada sai do navegador.
export const MOST = 12;
const two = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');

export function readPalette(text) {
  const src = String(text || '').slice(0, 20000);
  const out = [];
  const add = (hex) => {
    const h = '#' + (hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.slice(0, 6)).toLowerCase();
    if (!out.includes(h) && out.length < MOST) out.push(h);
  };
  // Color Hunt junta quatro cores numa palavra só
  const hunt = src.match(/colorhunt\.co\/palette\/([0-9a-f]{24})\b/i);
  if (hunt) {
    hunt[1].match(/.{6}/g).forEach(add);
    return out;
  }
  // Coolors: as cores são a última parte do endereço
  const cool = src.match(/coolors\.co\/[^\s?#]*?((?:[0-9a-f]{6}-)+[0-9a-f]{6}|[0-9a-f]{6})(?=[/?#\s]|$)/i);
  if (cool) {
    cool[1].split('-').forEach(add);
    return out;
  }
  const rx = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])|rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})|(?<![0-9a-z#])([0-9a-f]{6})(?![0-9a-z])/gi;
  for (const m of src.matchAll(rx)) {
    if (m[2] !== undefined) add(two(m[2]) + two(m[3]) + two(m[4]));
    else add(m[1] || m[5]);
  }
  return out;
}
