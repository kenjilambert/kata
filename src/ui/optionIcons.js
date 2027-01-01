// O desenho pequeno de cada opção: quem escolhe vê o que vai sair, sem
// precisar conhecer a palavra. Uma lista só, pra a mesma ideia ter o mesmo
// desenho em toda aba. A chave é "lista.valor".
const dots = (list) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
const rects = (list) => list.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('');
const line = (d, w = 1.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const A = 'M2.5 16 9 2l6.5 14M5 11.5h8';
const bars = (h) => rects(h.map((v, i) => [2 + i * 3, 16 - v, 2, v]));

const ICONS = {
  // Textura: como a imagem vira desenho
  'texture.tone': `<path d="M2 2h4.2v4.2H2Z"/><path d="M7 6.2V2a4.2 4.2 0 0 1 4.2 4.2Z"/>${dots([[14, 4.1, 1.2]])}<path d="M2 7h4.2v4.2H2ZM7 7h4.2L7 11.2Z"/>${dots([[14, 9.1, 1.6]])}<path d="M2 11.9h4.2v4.2H2Zm5 0h4.2v4.2H7Zm5 4.2 4.2-4.2v4.2Z"/>`,
  'texture.blend': '<path fill-rule="evenodd" d="M2 2h6.5v6.5H2ZM5.250 3.400a1.850 1.850 0 1 0 0 3.700a1.850 1.850 0 1 0 0-3.700ZM9.500 2H16v6.500H9.500ZM12.750 3.300l-1.950 1.950l1.950 1.950l1.950-1.950ZM2 9.500h6.500V16H2ZM3.600 11.100v3.300h3.300ZM9.500 9.500H16V16H9.500ZM11.200 11.200v3.100h3.100v-3.100Z"/>',
  'texture.grit': dots([[3, 3.4, 1.3], [6.4, 2.6, 0.7], [5.4, 6.2, 1.7], [9.6, 4.6, 0.9], [13.8, 3.6, 0.6], [2.9, 9.6, 1.5], [7.6, 10.2, 1.9], [11.4, 7.8, 0.8], [15, 8.4, 0.5], [4.6, 14.2, 1.8], [9.4, 14.8, 1.1], [12.6, 11.8, 0.7], [15.2, 14.6, 0.5]]),
  'texture.halftone': dots([[3.5, 3.5, 2.4], [9, 3.5, 1.7], [14.5, 3.5, 0.9], [3.5, 9, 1.9], [9, 9, 1.2], [14.5, 9, 0.6], [3.5, 14.5, 1.3], [9, 14.5, 0.8]]),
  'texture.dither': rects([[2, 2, 3.5, 3.5], [5.5, 5.5, 3.5, 3.5], [2, 9, 3.5, 3.5], [9, 2, 3.5, 3.5], [5.5, 12.5, 3.5, 3.5], [2, 5.5, 3.5, 3.5], [12.5, 12.5, 3.5, 3.5], [12.5, 5.5, 1.7, 1.7]]),
  'texture.fit': rects([[2, 2, 7, 7], [10, 2, 6, 3], [10, 6, 2.5, 3], [13.5, 6, 2.5, 3], [2, 10, 3, 6], [6, 10, 10, 2.5], [6, 13.5, 4.5, 2.5], [11.5, 13.5, 4.5, 2.5]]),
  'texture.contour': line('M9 2.5c4 0 6.5 2.500 6.500 6s-3 7-7 7-6-3-6-6.500 2.500-6.500 6.500-6.500ZM9 5.700c2.300 0 3.500 1.300 3.500 3.200s-1.700 3.600-3.700 3.600-3.200-1.500-3.200-3.300S7 5.700 9 5.700Z', 1.4) + dots([[8.9, 9.1, 1]]),
  'texture.lines': '<path d="M2 3.200h14v.6H2Zm0 3h14l-6 1.200H2Zm0 3.200h14l-5 2.200H2Zm0 4h14L9 16H2Z"/>',
  'texture.ink': `${dots([[7, 7, 4.6]])}${line('M11.300 6.400a4.600 4.600 0 1 1-4.900 4.900')}`,
  // Fontes: de que a letra é feita
  'type.pixel': rects([[7.5, 2, 3, 3], [4.500, 5, 3, 3], [10.500, 5, 3, 3], [2, 8, 3, 3], [5, 8, 8, 3], [13, 8, 3, 3], [2, 11, 3, 5], [13, 11, 3, 5]]),
  'type.fill': '<path d="M7 2h4l5 14h-3.600l-1-3H6.600l-1 3H2Zm.6 8h2.800L9 5.700Z" fill-rule="evenodd"/>',
  'type.outline': '<path d="M7 2h4l5 14h-3.600l-1-3H6.600l-1 3H2Zm.6 8h2.800L9 5.700Z" fill="none" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/>',
  'type.tone': '<path d="M7 2h4l1.100 3H5.900Z"/><path d="M5.500 6.200h7l1 2.800h-9Z" opacity=".7"/><path d="M4.100 10.200h9.800l.9 2.600H3.200Z" opacity=".45"/><path d="M2.800 13.900h12.400L16 16H2Z" opacity=".25"/>',
  'type.icons': dots([[9, 3.500, 1.700], [5.800, 7.500, 1.700], [12.200, 7.500, 1.700], [3.600, 14.300, 1.700], [14.400, 14.300, 1.700]]) + rects([[2.200, 9.600, 2.800, 2.800], [7.600, 9.600, 2.800, 2.800], [13, 9.600, 2.800, 2.800]]),
  'curve.none': rects([[2, 7.500, 14, 3]]),
  'curve.arc': line('M2 12.500a7.800 7.800 0 0 1 14 0', 3),
  'curve.circle': line('M9 3a6 6 0 1 1-.01 0', 2.600),
  'curve.wave': line('M1.500 9q3.750-6 7.500 0t7.500 0', 3),
  'curve.bulge': '<path d="M2 7q7-7 14 0v4q-7 7-14 0Z"/>',
  'curve.skew': '<path d="M6 5h11l-5 8H1Z"/>',
  // Som: onde o grid acende
  'sound.bars': bars([5, 9, 13, 8, 4]),
  'sound.middle': rects([[2, 6.500, 2, 5], [5, 4, 2, 10], [8, 2, 2, 14], [11, 5, 2, 8], [14, 7, 2, 4]]),
  'sound.line': line('M1.500 9h2.500l2-6 3 12 3-9 1.500 3h3', 1.800),
  'sound.circle': Array.from({ length: 12 }, (_, i) => `<rect x="8.200" y="${i % 3 ? 2.500 : 1}" width="1.600" height="${i % 3 ? 3 : 4.500}" transform="rotate(${i * 30} 9 9)"/>`).join(''),
  'type.block': rects([[2, 2, 4.4, 4.4], [2, 6.9, 4.4, 4.4], [2, 11.8, 4.4, 4.4], [11.800, 2, 4.4, 4.4], [11.800, 11.8, 4.4, 4.4]]) + dots([[9.100, 9.100, 2.200]]),
  'type.bars': '<path d="M2 2h10v2H2zM2 6h4v2H2zM9 6h6v2H9zM2 10h8v2H2zM2 14h3v2H2zM8 14h8v2H8z"/>',
  'type.stroke': line('M4 16V5.500a4 4 0 0 1 8 0V8a4 4 0 0 1-8 0', 1.200) + line('M6.500 16V5.500a1.500 1.500 0 0 1 3 0', 1.200) + line('M14.500 16V9', 1.200),
  'sound.rings': line('M9 2a7 7 0 1 1-.01 0ZM9 5.200a3.800 3.800 0 1 1-.01 0Z', 1.700) + dots([[9, 9, 1.300]]),
  'sound.scatter': rects([[2, 3, 3, 3], [8, 2, 2, 2], [12.500, 5, 3.500, 3.500], [6, 7.500, 3, 3], [2, 11.500, 2, 2], [10.500, 11, 2, 2], [6.500, 13.500, 2.500, 2.500], [13.500, 13.500, 2.500, 2.500]]),
};

/** Põe o desenho em cada opção de uma lista: withIcons('texture', opções). */
export const withIcons = (list, options) => options.map((o) => {
  const art = ICONS[`${list}.${o.value}`];
  if (!art) return o;
  return {
    ...o,
    renderIcon() {
      const span = document.createElement('span');
      span.innerHTML = `<svg viewBox="0 0 18 18" width="18" height="18" fill="currentColor" aria-hidden="true">${art}</svg>`;
      return span;
    },
  };
});
