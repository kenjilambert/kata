// Tijolo e Half-drop desenham fora da tela a metade que volta pelo outro lado.
// Pra animar, cada peça precisa estar onde aparece: aqui sai a que ficou de
// fora e fica a cópia dela que está dentro.
let last = ['', ''];
export function motionSvg(text) {
  // peça solta tem as cópias acertadas no próprio motor da animação
  if (!text.includes('class="again"') || text.includes('class="loose"')) return text;
  if (last[0] === text) return last[1];
  const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  const { width: W, height: H } = svg.viewBox.baseVal;
  for (const el of svg.querySelectorAll('.cell')) {
    let m = new DOMMatrix();
    for (let n = el; n && n !== svg; n = n.parentNode) {
      const own = n.transform?.baseVal?.consolidate()?.matrix;
      if (own) m = new DOMMatrix([own.a, own.b, own.c, own.d, own.e, own.f]).multiply(m);
    }
    const s = Number(el.dataset.s) || 0;
    const at = m.transformPoint({ x: s / 2, y: s / 2 });
    const reach = (Math.abs(m.a) + Math.abs(m.b)) * (s / 2) - 0.01;
    if (at.x + reach <= 0 || at.x - reach >= W || at.y + reach <= 0 || at.y - reach >= H) el.remove();
  }
  svg.querySelectorAll('.again').forEach((el) => el.removeAttribute('class'));
  last = [text, new XMLSerializer().serializeToString(svg)];
  return last[1];
}
