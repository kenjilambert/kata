// Exemplos da Galeria vazia: cada um abre a aba dele já com o preset.
// [aba, pasta do preset, preset]. Imagens em /prontos/galeria (tools/prontos.mjs --galeria)
export const EXAMPLES = [
  ['data', 'data', 'ray'], ['grid-icons', 'tile', 'quilt'], ['illusion', 'illusion', 'cubes'], ['gradient', 'gradient', 'channels'], ['type', 'type', 'g_build'], ['mosaic', 'mosaic', 'pack'],
  ['sound', 'sound', 'vinyl'], ['texture', 'texture', 'chrome'], ['object', 'object', 'default'], ['data', 'data', 'optic'], ['gradient', 'gradient', 'flower'], ['illusion', 'illusion', 'hypno'],
];
let asked = null;
/** Pede um preset antes de trocar de aba: quem monta o painel dela atende. */
export const askPreset = (id, key) => (asked = { id, key });
export function takePreset(id) {
  if (asked?.id !== id) return null;
  const { key } = asked;
  asked = null;
  return key;
}
