// Cores da aba Ilusão, sempre do tema do Kata (sem paleta própria).
// A paleta chega de paletteFromPattern (object-3d/palettes.js): bg, colors,
// ramp (clara → escura) e ink (a mais escura).
//   two    — Duas cores: a mais clara e a tinta, o contraste máximo
//   ink    — Com preto: cada cor do tema alternada com a tinta
//   colors — Só cores: as cores do tema em sequência, sem preto
import { relativeLuminance } from '../../core/color.js';

const near = (a, b) => a.toLowerCase() === b.toLowerCase();

export function themeColors(pal) {
  const cols = pal.colors.filter((c) => !near(c, pal.ink) && relativeLuminance(c) > 0.02);
  return cols.length ? cols : [pal.ramp[0] || '#f1eec0'];
}

export function buildSequence(pal, mode = 'ink') {
  const light = pal.ramp[0] || '#f1eec0';
  const cols = themeColors(pal);
  if (mode === 'two') return [light, pal.ink];
  if (mode === 'colors') {
    if (cols.length >= 2) return cols.slice(0, 8);
    return [cols[0], near(pal.bg, cols[0]) ? pal.ink : pal.bg];
  }
  // com preto: cor, tinta, cor, tinta... (até 4 cores)
  return cols.slice(0, 4).flatMap((c) => [c, pal.ink]);
}

// Deriva: fundo e forma em duas cores do tema; as bordas sempre em clara e
// escura (é o contraste das bordas que faz parecer que gira)
export function driftRoles(pal) {
  const cols = themeColors(pal);
  const light = pal.ramp[0] || '#f1eec0';
  const nonLight = cols.filter((c) => !near(c, light));
  const bg = nonLight[1] || nonLight[0] || pal.bg;
  const body = nonLight[0] && !near(nonLight[0], bg) ? nonLight[0] : light;
  return { ink: pal.ink, light, bg, body };
}
