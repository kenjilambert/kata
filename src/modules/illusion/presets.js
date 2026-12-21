// Presets da aba Ilusão. Nomes simples, cada um mostrando uma figura de um
// jeito diferente. "state" é aplicado por cima do Padrão.
export const PRESETS = [
  { id: 'hole', name: { pt: 'Buraco', en: 'Hole' }, state: { kind: 'tunnel', checker: true, density: 28, twist: 0.35, colorMode: 'two' } },
  { id: 'rings', name: { pt: 'Anéis coloridos', en: 'Color rings' }, state: { kind: 'tunnel', density: 20, colorMode: 'ink', center: [0.18, -0.12] } },
  { id: 'rays', name: { pt: 'Raios', en: 'Rays' }, state: { kind: 'wave', wave: 'zigzag', density: 40, twist: 0.3, colorMode: 'two' } },
  { id: 'breath', name: { pt: 'Respiração', en: 'Breath' }, state: { kind: 'wave', density: 30, twist: 0.6, colorMode: 'colors', speed: 'slow' } },
  { id: 'well', name: { pt: 'Poço', en: 'Well' }, state: { kind: 'squares', density: 26, twist: 0.45, colorMode: 'two' } },
  { id: 'four', name: { pt: 'Quatro poços', en: 'Four wells' }, state: { kind: 'squares', density: 22, twist: 0.6, colorMode: 'ink', repeat: 2 } },
  { id: 'ball', name: { pt: 'Bola listrada', en: 'Striped ball' }, state: { kind: 'bulge', density: 40, colorMode: 'two', speed: 'slow' } },
  { id: 'shake', name: { pt: 'Tremor', en: 'Shimmer' }, state: { kind: 'shimmer', density: 36, colorMode: 'two' } },
  { id: 'turn', name: { pt: 'Giro falso', en: 'Fake turn' }, state: { kind: 'drift', density: 30, speed: 'slow' } },
  { id: 'hypno', name: { pt: 'Hipnose', en: 'Hypnosis' }, state: { kind: 'spiral', density: 16, twist: 0.9, colorMode: 'two', speed: 'fast' } },
];
