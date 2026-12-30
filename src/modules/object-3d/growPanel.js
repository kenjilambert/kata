// O painel da Estrutura: linhas, placas, profundidade e movimento.
import { words } from '../../core/i18n.js';

const L = {
  pt: {
    lines: 'Linhas', n: 'Ramos', turn: 'Curvas', tall: 'Altura', spread: 'Largura', line: 'Grossura',
    tiles: 'Placas', amount: 'Quantidade', shape: 'Forma', style: 'Preenchimento', mix: 'Misturado', solid: 'Cheio', outline: 'Contorno', double: 'Duplo',
    size: 'Tamanho', big: 'Placas grandes', sheets: 'Paredes de placas',
    depth: 'Profundidade', fog: 'Some ao longe', cut: 'Corta a frente', cutTour: 'Nesta câmera, o corte das camadas é automático.',
    moving: 'Crescimento', cycle: 'Cresce e recolhe', dur: 'Duração da volta', pulse: 'Pulsos nas linhas', spin: 'Placas giram', at: 'Quanto cresceu',
    tour: 'Caminho', layers: 'Por dentro', climb: 'Subindo', around: 'Em volta', tourHint: 'Arraste pra olhar pros lados. Ao soltar, a câmera volta pro caminho.',
  },
  en: {
    lines: 'Lines', n: 'Branches', turn: 'Bends', tall: 'Height', spread: 'Width', line: 'Thickness',
    tiles: 'Plates', amount: 'Amount', shape: 'Shape', style: 'Fill', mix: 'Mixed', solid: 'Solid', outline: 'Outline', double: 'Double',
    size: 'Size', big: 'Large plates', sheets: 'Plate walls',
    depth: 'Depth', fog: 'Fade with distance', cut: 'Cut from the front', cutTour: 'With this camera, layers are cut automatically.',
    moving: 'Growth', cycle: 'Grow and retract', dur: 'Loop length', pulse: 'Pulses on lines', spin: 'Rotate plates', at: 'Growth amount',
    tour: 'Path', layers: 'Fly through', climb: 'Climb', around: 'Full circle', tourHint: 'Drag to look around. Let go and the camera returns to its path.',
  },
};
export const growWord = (k) => words(L)[k];

export function growSections({ S, h, still, rebuild }) {
  const w = growWord;
  const pct = (v) => `${v}%`;
  const of = (key, name, min, max, step, o = {}) => h.slider(key, min, max, step, { label: w(name), ...o });
  const part = { fmt: pct, scale: 100 };
  const lines = [
    of('growN', 'n', 0, 220, 1, { soft: true }),
    of('growTurn', 'turn', 0, 100, 1, part),
    of('growTall', 'tall', 5, 150, 1, { ...part, soft: true }),
    of('growSpread', 'spread', 5, 150, 1, { ...part, soft: true }),
    of('growLine', 'line', 20, 600, 5, { ...part, soft: true, structural: false }),
  ];
  const tiles = [h.toggle('growTilesOn', w('tiles'), rebuild, true)];
  if (S.growTilesOn)
    tiles.push(
      h.icon('growShape', w('shape')),
      h.seg('growStyle', ['mix', 'solid', 'outline', 'double'].map((k) => ({ value: k, label: w(k) })), { label: w('style') }),
      of('growTiles', 'amount', 5, 100, 1, part),
      of('growSize', 'size', 30, 180, 1, { ...part, structural: false }),
      of('growBig', 'big', 0, 60, 1),
      of('growSheets', 'sheets', 0, 24, 1)
    );
  const depth = [of('growFog', 'fog', 0, 100, 1, { ...part, structural: false })];
  if (still || S.camMove !== 'journey') depth.push(of('growCut', 'cut', 0, 100, 1, { ...part, structural: false }));
  else depth.push(h.hint(w('cutTour')));
  const move = still
    ? [of('growAt', 'at', 0, 100, 1, { ...part, structural: false })]
    : [
        h.toggle('growCycle', w('cycle'), rebuild),
        h.toggle('growPulse', w('pulse'), rebuild),
        ...(S.growTilesOn ? [h.toggle('growSpin', w('spin'), rebuild)] : []),
        ...(S.growCycle || S.growPulse || (S.growSpin && S.growTilesOn) || S.camMove === 'journey' ? [of('growDur', 'dur', 8, 60, 1, { fmt: (v) => `${v} s`, structural: false })] : []),
      ];
  return [
    [w('lines'), lines, 'grow-lines'],
    [w('tiles'), tiles, 'grow-tiles'],
    [w('moving'), move, 'grow-move'],
    [w('depth'), depth, 'grow-depth'],
  ];
}
