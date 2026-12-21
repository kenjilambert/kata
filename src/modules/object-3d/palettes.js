// Paletas da aba Objeto: são os MESMOS temas do resto do Kata (core/palette.js),
// sem paleta própria, pra aba não fugir da cara do site. De cada tema sai:
//   bg     — o fundo do tema (sólido; o "gradiente" do fundo é o do módulo
//            Gradiente, pintado com as formas do Azulejo, ver engine.js)
//   colors — as cores do tema na ordem original (faces do cubo mágico)
//   ramp   — as mesmas cores da mais clara pra mais escura (malhas)
//   ink    — a cor mais escura (corpo do cubo, linhas, ícones)
import { PRESETS } from '../../core/palette.js';
import { relativeLuminance } from '../../core/color.js';

function fromKataPreset(preset) {
  const colors = preset.colors.map((c) => c.color);
  const ramp = [...colors].sort((x, y) => relativeLuminance(y) - relativeLuminance(x));
  const darkest = [...colors, preset.background].sort((x, y) => relativeLuminance(x) - relativeLuminance(y))[0];
  return {
    label: preset.label,
    bg: preset.background,
    colors,
    weights: preset.colors.map((c) => c.weight ?? 1),
    ramp,
    ink: relativeLuminance(darkest) < 0.08 ? darkest : '#0a0a0a',
  };
}

export const ALL_PALETTES = (() => {
  const out = {};
  for (const [key, preset] of Object.entries(PRESETS)) {
    if (key === 'blank') continue;
    out[key] = fromKataPreset(preset);
  }
  return out;
})();

export const PALETTE_KEYS = Object.keys(ALL_PALETTES);

export function clonePalette(key) {
  const p = ALL_PALETTES[key] || ALL_PALETTES.kata;
  return {
    label: p.label,
    bg: p.bg,
    colors: [...p.colors],
    weights: [...p.weights],
    ramp: [...p.ramp],
    ink: p.ink,
  };
}

// paleta da aba a partir do estado de cor COMPARTILHADO do Kata
// (core/patternState.js: tema, cores e fundo editados no Azulejo, Gradiente,
// Espelho ou aqui) — é o que liga o Objeto aos mesmos editores das outras
// abas. ALL_PALETTES acima fica como referência dos temas de fábrica.
export function paletteFromPattern(state, label = 'Kata') {
  const colors = state.colors?.length ? state.colors : [{ color: '#f2ead3', weight: 1 }];
  return fromKataPreset({ label, background: state.background || '#0a0a0a', colors });
}
