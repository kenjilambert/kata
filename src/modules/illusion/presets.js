// Presets da aba Ilusão. Nomes simples, cada um mostrando uma figura de um
// jeito diferente. "state" é aplicado por cima do Padrão.
export const PRESETS = [
  { id: 'deep', name: { pt: 'Poço de formas', en: 'Shape well' }, state: { kind: 'tunnel', density: 40, twist: 0.3, colorMode: 'ink' } },
  { id: 'zoom', name: { pt: 'Zoom sem fim', en: 'Endless zoom' }, state: { kind: 'infinite', infCells: 5, colorMode: 'ink' } },
  { id: 'zoomTurn', name: { pt: 'Zoom em espiral', en: 'Spiral zoom' }, state: { kind: 'infinite', infCells: 4, infStep: 1.5, infTurn: 12, colorMode: 'colors', shapeRhythm: 'one' } },
  { id: 'lens', name: { pt: 'Lente', en: 'Lens' }, state: { kind: 'swell', density: 44, colorMode: 'two' } },
  { id: 'kaleido', name: { pt: 'Caleidoscópio', en: 'Kaleidoscope' }, state: { kind: 'kaleido', density: 36, twist: 0.2, colorMode: 'ink' } },
  { id: 'moire', name: { pt: 'Ondas fantasma', en: 'Ghost waves' }, state: { kind: 'moire', density: 40, twist: 0.2, colorMode: 'two' } },
  { id: 'pulse', name: { pt: 'Pulso', en: 'Pulse' }, state: { kind: 'pulse', density: 30, colorMode: 'ink' } },
  { id: 'drain', name: { pt: 'Ralo', en: 'Drain' }, state: { kind: 'swirl', density: 34, twist: 0.6, colorMode: 'two' } },
  { id: 'hole', name: { pt: 'Buraco liso', en: 'Plain hole' }, state: { kind: 'tunnel', checker: true, density: 28, twist: 0.35, colorMode: 'two', shapesOn: false } },
  { id: 'rings', name: { pt: 'Anéis coloridos', en: 'Color rings' }, state: { kind: 'tunnel', density: 20, colorMode: 'ink', center: [0.18, -0.12] } },
  { id: 'rays', name: { pt: 'Raios', en: 'Rays' }, state: { kind: 'wave', wave: 'zigzag', density: 40, twist: 0.3, colorMode: 'two' } },
  { id: 'breath', name: { pt: 'Respiração', en: 'Breath' }, state: { kind: 'wave', density: 30, twist: 0.6, colorMode: 'colors', speed: 'slow' } },
  { id: 'well', name: { pt: 'Poço', en: 'Well' }, state: { kind: 'squares', density: 26, twist: 0.45, colorMode: 'two' } },
  { id: 'four', name: { pt: 'Quatro poços', en: 'Four wells' }, state: { kind: 'squares', density: 22, twist: 0.6, colorMode: 'ink', repeat: 2 } },
  { id: 'ball', name: { pt: 'Bola listrada', en: 'Striped ball' }, state: { kind: 'bulge', density: 40, colorMode: 'two', speed: 'slow' } },
  { id: 'shake', name: { pt: 'Tremor', en: 'Shimmer' }, state: { kind: 'shimmer', density: 36, colorMode: 'two', shapesOn: false } },
  { id: 'turn', name: { pt: 'Giro falso', en: 'Fake turn' }, state: { kind: 'drift', density: 30, speed: 'slow' } },
  { id: 'hypno', name: { pt: 'Hipnose', en: 'Hypnosis' }, state: { kind: 'spiral', density: 16, twist: 0.9, colorMode: 'two', speed: 'fast', shapesOn: false } },
];
