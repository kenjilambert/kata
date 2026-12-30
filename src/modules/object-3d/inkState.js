// Símbolos, Hachuras, Figuras e Canos: os ajustes de fábrica e até onde cada um vai.
export const INK_KINDS = ['marks', 'hatch', 'figures', 'pipes'];
export const isInk = (S) => INK_KINDS.includes(S.shape);
/** os tipos com câmera que viaja sozinha */
export const canTravel = (shape) => shape === 'grow' || INK_KINDS.includes(shape);

export const INK_MIX = ['auto', 'darken', 'lighten', 'cover'];
export const INK_TOURS = ['tilt', 'close', 'around'];
export const MARK_LAYOUTS = ['grid', 'split', 'shape'];
export const MARK_DRAWS = ['mix', 'flower', 'star', 'cross', 'drops', 'icon'];
export const MARK_FILLS = ['mix', 'outline', 'solid'];
export const HATCH_SHAPES = ['mix', 'sheets', 'bars', 'shards', 'circles'];
export const HATCH_FILLS = ['lines', 'dots', 'cross', 'solid'];
export const FIG_MARKS = ['signs', 'dots', 'icon'];
export const FIG_COLORS = ['parts', 'mix', 'bands'];
export const PIPE_JOINTS = ['ball', 'plain', 'cube'];
export const PIPE_LOOKS = ['shiny', 'flat', 'dots', 'stripes'];
export const PIPE_ENDS = ['dissolve', 'retract'];
/** placa vista de frente não tem volta inteira: de quina ela some */
export const toursOf = (shape) => (shape === 'marks' || shape === 'hatch' ? ['tilt', 'close'] : INK_TOURS);

export const INK_ZERO = {
  inkDur: 20, inkAt: 0.5, inkMix: 'auto', inkTour: 'tilt',
  markLayout: 'split', markN: 16, markDepth: 4, markUneven: 0.35, markSize: 1, markGaps: 0, markForms: 3,
  markDraw: 'mix', markShape: 'random', markKinds: 12, markLayers: 4, markFill: 'mix', markWeight: 1,
  markMorph: 4, markTurn: true, markField: 0, markWave: 1.2, markBand: false, markLift: 0.5, markRelief: 0,
  hatchShape: 'mix', hatchN: 16, hatchLooks: 4, hatchFrame: true, hatchGuides: 0.5, hatchFill: 'lines', hatchGap: 0.45, hatchLine: 0.55, hatchDrift: 0.4, hatchLift: 0.5,
  figList: 'rose,butterflies', figN: 6000, figScatter: 0.6, figDust: 0.2, figMarks: 'signs', figShape: 'random', figSize: 1, figWeight: 1, figColor: 'parts', figSnap: false, figCell: 0.5, figBand: false,
  pipeN: 26, pipeGrid: 15, pipeDeep: 0.7, pipeTurn: 0.45, pipeThick: 0.55, pipeSquare: false, pipeJoint: 'ball', pipePots: true, pipeLook: 'shiny', pipeOne: false, pipeFog: 0.35, pipeTogether: 3, pipeEnd: 'dissolve',
};
export const INK_RANGES = {
  inkDur: [6, 60], inkAt: [0, 1],
  markN: [1, 80], markDepth: [1, 6], markUneven: [0, 1], markSize: [0.2, 2.5], markGaps: [0, 0.95], markForms: [1, 4], markKinds: [1, 24], markLayers: [1, 5], markWeight: [0.2, 4],
  markMorph: [0, 12], markField: [0, 1], markWave: [0.2, 6], markLift: [0, 3], markRelief: [0, 3],
  hatchN: [1, 40], hatchLooks: [1, 8], hatchGuides: [0, 2], hatchGap: [0.08, 4], hatchLine: [0.05, 0.95], hatchDrift: [0, 1], hatchLift: [0, 3],
  figN: [400, 16000], figScatter: [0, 3], figDust: [0, 1], figSize: [0.2, 5], figWeight: [0.3, 3], figCell: [0.2, 2],
  pipeN: [1, 80], pipeGrid: [4, 34], pipeDeep: [0.05, 2], pipeTurn: [0, 1], pipeThick: [0.08, 1], pipeFog: [0, 1], pipeTogether: [1, 12],
};
export const INK_INTS = ['inkDur', 'markN', 'markDepth', 'markForms', 'markKinds', 'markLayers', 'markMorph', 'hatchN', 'hatchLooks', 'figN', 'pipeN', 'pipeGrid', 'pipeTogether'];
export const INK_ENUMS = {
  inkMix: INK_MIX, inkTour: INK_TOURS, markLayout: MARK_LAYOUTS, markDraw: MARK_DRAWS, markFill: MARK_FILLS, hatchShape: HATCH_SHAPES, hatchFill: HATCH_FILLS,
  figMarks: FIG_MARKS, figColor: FIG_COLORS, pipeJoint: PIPE_JOINTS, pipeLook: PIPE_LOOKS, pipeEnd: PIPE_ENDS,
};
