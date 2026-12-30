// O painel de Símbolos, Hachuras, Figuras e Canos.
import { words } from '../../core/i18n.js';
import { FIGURES, figureList } from './figurePlan.js';
import { MARK_LAYOUTS, MARK_DRAWS, MARK_FILLS, HATCH_SHAPES, HATCH_FILLS, FIG_MARKS, FIG_COLORS, PIPE_JOINTS, PIPE_LOOKS, PIPE_ENDS, INK_MIX } from './inkState.js';

const L = {
  pt: {
    grid: 'Grade', draw: 'Desenho', moving: 'Volta', depth: 'Profundidade', layout: 'Organização', lay_grid: 'Grade', lay_split: 'Divide', lay_shape: 'Vira forma',
    n: 'Símbolos por lado', splits: 'Divisões', uneven: 'Tamanhos misturados', size: 'Tamanho', gaps: 'Vazios', forms: 'Formas na volta',
    kind: 'Tipo', d_mix: 'Misturado', d_flower: 'Flores', d_star: 'Estrelas', d_cross: 'Cruzes', d_drops: 'Gotas', d_icon: 'Formas', shape: 'Forma', kinds: 'Desenhos diferentes', layers: 'Camadas de tinta',
    fill: 'Preenchimento', f_mix: 'Misturado', f_outline: 'Contorno', f_solid: 'Cheio', weight: 'Espessura',
    mix: 'Mistura das cores', m_auto: 'Automática', m_darken: 'Escurece', m_lighten: 'Clareia', m_cover: 'Cobre',
    dur: 'Duração da volta', at: 'Momento', morph: 'Trocas de desenho', turn: 'Gira', field: 'Onda de tamanho', wave: 'Detalhe da onda', band: 'Faixa que passa', lift: 'Distância das camadas', relief: 'Relevo da onda',
    sheets: 'Placas', lines: 'Linhas', h_mix: 'Misturado', h_sheets: 'Placas', h_bars: 'Faixas', h_shards: 'Lascas', h_circles: 'Círculos', amount: 'Quantidade', looks: 'Composições na volta', frame: 'Moldura', guides: 'Linhas de construção',
    hf_lines: 'Linhas', hf_dots: 'Pontos', hf_cross: 'Xadrez', hf_solid: 'Cheio', gap: 'Espaço entre linhas', drift: 'Balanço',
    figures: 'Figuras', figHint: 'Escolha até 6. Elas viram uma na outra na ordem do número.', points: 'Pontos', scatter: 'Espalha na troca', dust: 'Símbolos em volta', marks: 'Símbolo', k_signs: 'Sinais', k_dots: 'Pontos', k_icon: 'Formas',
    color: 'Cor', c_parts: 'Por parte', c_mix: 'Misturada', c_bands: 'Por altura', snap: 'Prende na grade', cell: 'Tamanho da grade',
    rose: 'Rosa', butterflies: 'Borboletas', butterfly: 'Borboleta', fish: 'Peixe', school: 'Cardume', runner: 'Corrida', ladybug: 'Joaninha', globe: 'Planeta', knot: 'Nó', scan: 'Seu scan',
    pipes: 'Canos', space: 'Espaço', wide: 'Casas no lado maior', deep: 'Fundo do espaço', bends: 'Curvas', thick: 'Espessura', section: 'Formato do cano', round: 'Redondo', square: 'Quadrado', joint: 'Nas curvas', j_ball: 'Bola', j_plain: 'Lisa', j_cube: 'Cubo', pots: 'Bules nas curvas',
    look: 'Material', l_shiny: 'Brilhante', l_flat: 'Chapado', l_dots: 'Dither', l_stripes: 'Listras', one: 'Uma cor só', fog: 'Some ao longe', together: 'Canos ao mesmo tempo', end: 'No fim', e_dissolve: 'Desmancha', e_retract: 'Recolhe',
    tour: 'Caminho', tilt: 'Inclina', close: 'Aproxima', around: 'Em volta',
  },
  en: {
    grid: 'Grid', draw: 'Drawing', moving: 'Loop', depth: 'Depth', layout: 'Arrangement', lay_grid: 'Grid', lay_split: 'Divide', lay_shape: 'Form shapes',
    n: 'Symbols per side', splits: 'Divisions', uneven: 'Mixed sizes', size: 'Size', gaps: 'Gaps', forms: 'Shapes per loop',
    kind: 'Type', d_mix: 'Mixed', d_flower: 'Flowers', d_star: 'Stars', d_cross: 'Crosses', d_drops: 'Drops', d_icon: 'Shapes', shape: 'Shape', kinds: 'Different drawings', layers: 'Ink layers',
    fill: 'Fill', f_mix: 'Mixed', f_outline: 'Outline', f_solid: 'Solid', weight: 'Thickness',
    mix: 'Color blending', m_auto: 'Automatic', m_darken: 'Darken', m_lighten: 'Lighten', m_cover: 'Cover',
    dur: 'Loop length', at: 'Moment', morph: 'Drawing changes', turn: 'Rotate', field: 'Size wave', wave: 'Wave detail', band: 'Passing band', lift: 'Layer distance', relief: 'Wave relief',
    sheets: 'Sheets', lines: 'Lines', h_mix: 'Mixed', h_sheets: 'Sheets', h_bars: 'Bars', h_shards: 'Shards', h_circles: 'Circles', amount: 'Amount', looks: 'Layouts per loop', frame: 'Frame', guides: 'Construction lines',
    hf_lines: 'Lines', hf_dots: 'Dots', hf_cross: 'Crosshatch', hf_solid: 'Solid', gap: 'Line spacing', drift: 'Sway',
    figures: 'Figures', figHint: 'Pick up to 6. They turn into each other in the order shown.', points: 'Points', scatter: 'Scatter on change', dust: 'Symbols around', marks: 'Symbol', k_signs: 'Signs', k_dots: 'Dots', k_icon: 'Shapes',
    color: 'Color', c_parts: 'By part', c_mix: 'Mixed', c_bands: 'By height', snap: 'Snap to grid', cell: 'Grid size',
    rose: 'Rose', butterflies: 'Butterflies', butterfly: 'Butterfly', fish: 'Fish', school: 'School', runner: 'Runner', ladybug: 'Ladybug', globe: 'Planet', knot: 'Knot', scan: 'Your scan',
    pipes: 'Pipes', space: 'Space', wide: 'Cells on the long side', deep: 'Space depth', bends: 'Bends', thick: 'Thickness', section: 'Pipe profile', round: 'Round', square: 'Square', joint: 'At the bends', j_ball: 'Ball', j_plain: 'Smooth', j_cube: 'Cube', pots: 'Teapots at the bends',
    look: 'Material', l_shiny: 'Glossy', l_flat: 'Flat', l_dots: 'Dither', l_stripes: 'Stripes', one: 'Single color', fog: 'Fade with distance', together: 'Pipes at once', end: 'At the end', e_dissolve: 'Dissolve', e_retract: 'Retract',
    tour: 'Path', tilt: 'Tilt', close: 'Move in', around: 'Full circle',
  },
};
export const inkWord = (k) => words(L)[k];

const ART = {
  rubik: '<path d="M3 3h12v12H3zM7 3v12M11 3v12M3 7h12M3 11h12"/>',
  grow: '<path d="M9 16V9M9 11H4V6M9 9h5V4"/><path d="M2 2h4v4H2zM12 1h4v4h-4z"/>',
  marks: '<path d="M9 2v14M2 9h14M4.2 4.2l9.6 9.6M13.8 4.2l-9.6 9.6"/><circle cx="9" cy="9" r="3.4"/>',
  hatch: '<path d="M2 6L6 2M2 11L11 2M4 14L14 4M8 15l7-7M13 15l2-2"/>',
  figures: '<circle cx="9" cy="4" r="1.1"/><circle cx="5" cy="6.5" r="1.1"/><circle cx="13" cy="6.5" r="1.1"/><circle cx="7" cy="9.5" r="1.1"/><circle cx="11" cy="9.5" r="1.1"/><circle cx="9" cy="13" r="1.1"/><circle cx="9" cy="16" r="1.1"/>',
  pipes: '<path stroke-width="3.2" d="M3 2v7h8v7M11 9h5"/>',
  scan: '<path d="M2 6V2h4M12 2h4v4M16 12v4h-4M6 16H2v-4M9 5l4 2v4l-4 2-4-2V7z"/>',
  obj: '<path d="M9 2l6 3.5v7L9 16l-6-3.5v-7zM3 5.5L9 9l6-3.5M9 9v7"/>',
  d_mix: '<circle cx="5" cy="5" r="3"/><path d="M13 2v6M10 5h6M3 11l4 4M7 11l-4 4M13 10l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  d_flower: '<circle cx="9" cy="4.6" r="2.6"/><circle cx="13.4" cy="9" r="2.6"/><circle cx="9" cy="13.4" r="2.6"/><circle cx="4.6" cy="9" r="2.6"/>',
  d_star: '<path d="M9 1.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z"/>',
  d_cross: '<path stroke-width="2.6" d="M9 3v12M3 9h12"/>',
  d_drops: '<path fill="currentColor" d="M5.5 3a3.4 3.4 0 0 1 3 2q.5 1 1.5 1a4.5 4.5 0 1 1-4 6q-.4-1.6-1.6-2.4A3.4 3.4 0 0 1 5.5 3z"/>',
  d_icon: '<path fill="currentColor" d="M2 2h6v6a6 6 0 0 1-6-6zM10 10h6v6zM10 2h6v6h-6z"/><circle fill="currentColor" cx="5" cy="13" r="3"/>',
  rose: '<path d="M9 9.5c-3 0-4.500-2-4.500-4.500C6 5 7 4 9 2c2 2 3 3 4.500 3 0 2.500-1.500 4.500-4.500 4.500zM9 9.500V16M9 14c-2 0-3-1-4-2.500M9 13c2 0 3-.5 4-2"/>',
  butterflies: '<path d="M5 7C3 3 1 4 2 6s2 1 3 1c1 0 2 1 3-1s-1-3-3 1zM13 14c-2-4-4-3-3-1s2 1 3 1c1 0 2 1 3-1s-1-3-3 1z"/>',
  butterfly: '<path d="M9 5v9M9 8C7 2 1 2 2 6c.6 2.600 4 3 7 2-4 0-5 3-4 5s3 0 4-3M9 8c2-6 8-6 7-2-.6 2.600-4 3-7 2 4 0 5 3 4 5s-3 0-4-3"/>',
  fish: '<path d="M6 9c2-4 8-5 10.500 0C14 14 8 13 6 9zM6 9L1.500 5.500v7z"/><circle cx="13" cy="8.200" r=".5"/>',
  school: '<path d="M4 4.500c1.500-2 4-2 5.500 0-1.500 2-4 2-5.500 0zM4 4.500L1.500 3v3zM10.500 9c1.500-2 4-2 5.500 0-1.500 2-4 2-5.500 0zM10.500 9L8 7.500v3zM4.500 13.500c1.500-2 4-2 5.500 0-1.500 2-4 2-5.500 0zM4.500 13.500L2 12v3z"/>',
  runner: '<circle cx="11.500" cy="3" r="1.700"/><path d="M10.500 6L8 10.500l3 2V16.500M8 10.500L6.500 13.500H3M10.500 6L6.500 6.500 5 9M10.500 6l2.500 2.500h2.500"/>',
  ladybug: '<path d="M9 5v11M3.500 10.500a5.500 5.500 0 0 1 11 0 5.500 5.500 0 0 1-11 0zM6.500 5.500a2.500 2.500 0 0 1 5 0"/><circle fill="currentColor" cx="6.500" cy="9" r=".8"/><circle fill="currentColor" cx="11.500" cy="9" r=".8"/><circle fill="currentColor" cx="7" cy="12.500" r=".8"/><circle fill="currentColor" cx="11" cy="12.500" r=".8"/>',
  globe: '<circle cx="9" cy="9" r="5"/><path d="M2 12.500c-3 4 10-1 14-7 1-1.700 0-2-2-1.500"/>',
  knot: '<path d="M9 3c5 0 5 7 0 9-4 1.600-7-1-5-4 2-2.700 7-2 9 1s0 6-3 5C6 13 5 3 9 3z"/>',
};
export const inkIcon = (k) => {
  const s = document.createElement('span');
  s.innerHTML = `<svg viewBox="0 0 18 18" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${ART[k] || ''}</svg>`;
  return s;
};

// várias figuras, cada uma com o número da vez dela
function figurePicker(S, scan, pick) {
  const box = document.createElement('div');
  box.className = 'control control-segmented';
  const name = document.createElement('span');
  name.className = 'control-label';
  name.textContent = inkWord('figures');
  const row = document.createElement('div');
  row.className = 'segmented-row segmented-tiles tiles-many fig-picker';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', name.textContent);
  box.append(name, row);
  const paint = () => {
    const now = figureList(S.figList, scan);
    for (const b of row.children) {
      const at = now.indexOf(b.dataset.k);
      b.classList.toggle('active', at >= 0);
      b.setAttribute('aria-pressed', String(at >= 0));
      b.lastChild.textContent = at >= 0 && now.length > 1 ? at + 1 : '';
    }
  };
  for (const k of FIGURES) {
    if (k === 'scan' && !scan) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'segmented-option';
    b.dataset.k = k;
    const icon = inkIcon(k === 'scan' ? 'scan' : k);
    icon.classList.add('segmented-icon');
    const t = document.createElement('span');
    t.textContent = inkWord(k);
    const turn = document.createElement('i');
    turn.className = 'fig-turn';
    b.append(icon, t, turn);
    b.addEventListener('click', () => {
      const now = figureList(S.figList, scan);
      const next = now.includes(k) ? (now.length > 1 ? now.filter((x) => x !== k) : now) : [...now.slice(0, 5), k];
      pick(next.join(','));
      paint();
    });
    row.append(b);
  }
  paint();
  return box;
}

export function inkSections({ S, h, still, rebuild, scan, setFigures, few }) {
  const w = inkWord;
  const of = (key, name, min, max, step, o = {}) => h.slider(key, min, max, step, { label: w(name), ...o });
  const off = (key, start, name, build) => h.maybe(key, start, w(name), build);
  const part = { fmt: (v) => `${v}%`, scale: 100 };
  const live = { ...part, structural: false };
  const seg = (key, name, list, pre, o = {}) => h.seg(key, list.map((k) => ({ value: k, label: w(pre + k), ...(o.icons ? { renderIcon: () => inkIcon(pre + k) } : {}) })), { label: w(name), ...o });
  const mix = () => seg('inkMix', 'mix', INK_MIX, 'm_');
  const time = still ? of('inkAt', 'at', 0, 100, 1, live) : of('inkDur', 'dur', 6, 60, 1, { fmt: (v) => `${v} s`, structural: false });
  if (S.shape === 'marks') {
    const grid = [seg('markLayout', 'layout', MARK_LAYOUTS, 'lay_', { after: rebuild })];
    if (S.markLayout === 'split') grid.push(of('markDepth', 'splits', 1, 6, 1));
    else grid.push(of('markN', 'n', 1, 60, 1, { soft: true }));
    if (S.markLayout === 'shape') grid.push(of('markForms', 'forms', 1, 4, 1));
    grid.push(off('markUneven', 0.35, 'uneven', () => of('markUneven', 'uneven', 0, 100, 1, part)), of('markSize', 'size', 20, 200, 1, { ...live, soft: true }), off('markGaps', 0.3, 'gaps', () => of('markGaps', 'gaps', 0, 90, 1, live)));
    const draw = [
      seg('markDraw', 'kind', MARK_DRAWS, 'd_', { icons: true, after: rebuild }),
      ...(S.markDraw === 'icon' ? [h.icon('markShape', w('shape'))] : [seg('markFill', 'fill', MARK_FILLS, 'f_'), of('markWeight', 'weight', 20, 300, 5, { ...live, soft: true })]),
      of('markKinds', 'kinds', 1, 24, 1),
      of('markLayers', 'layers', 1, 5, 1),
      mix(),
    ];
    const move = [
      time,
      off('markMorph', 4, 'morph', () => of('markMorph', 'morph', 0, 12, 1, { structural: false })),
      ...(still ? [] : [h.toggle('markTurn', w('turn'))]),
      h.toggle('markBand', w('band')),
      off('markField', 0.8, 'field', () => of('markField', 'field', 0, 100, 1, live)),
      ...(S.markField ? [of('markWave', 'wave', 20, 600, 5, live)] : []),
    ];
    return [[w('grid'), grid, 'ink-form'], [w('draw'), draw, 'ink-draw'], [w('moving'), move, 'ink-move'], [w('depth'), [off('markLift', 0.5, 'lift', () => of('markLift', 'lift', 0, 200, 1, { ...live, soft: true })), off('markRelief', 0.6, 'relief', () => of('markRelief', 'relief', 0, 200, 1, { ...live, soft: true }))], 'ink-depth']];
  }
  if (S.shape === 'hatch') {
    const form = [seg('hatchShape', 'kind', HATCH_SHAPES, 'h_'), of('hatchN', 'amount', 1, 40, 1), off('hatchGuides', 0.5, 'guides', () => of('hatchGuides', 'guides', 0, 150, 5, { ...part, soft: true })), h.toggle('hatchFrame', w('frame'), undefined, true)];
    const lines = [seg('hatchFill', 'fill', HATCH_FILLS, 'hf_', { after: rebuild }), ...(S.hatchFill === 'solid' ? [] : [of('hatchGap', 'gap', 10, 300, 1, { ...live, soft: true }), of('hatchLine', 'weight', 5, 95, 1, live)]), mix()];
    const move = [time, of('hatchLooks', 'looks', 1, 8, 1), ...(still ? [] : [off('hatchDrift', 0.4, 'drift', () => of('hatchDrift', 'drift', 0, 100, 1, live))])];
    return [[w('sheets'), form, 'ink-form'], [w('lines'), lines, 'ink-draw'], [w('moving'), move, 'ink-move'], [w('depth'), [off('hatchLift', 0.5, 'lift', () => of('hatchLift', 'lift', 0, 200, 1, { ...live, soft: true }))], 'ink-depth']];
  }
  if (S.shape === 'figures') {
    const form = [figurePicker(S, scan, setFigures), h.hint(w('figHint')), of('figN', 'points', 400, few ? 4200 : 12000, 100, { soft: true }), off('figScatter', 0.6, 'scatter', () => of('figScatter', 'scatter', 0, 200, 1, { ...live, soft: true })), off('figDust', 0.2, 'dust', () => of('figDust', 'dust', 0, 100, 1, part))];
    const draw = [
      seg('figMarks', 'marks', FIG_MARKS, 'k_', { after: rebuild }),
      ...(S.figMarks === 'icon' ? [h.icon('figShape', w('shape'))] : []),
      of('figSize', 'size', 20, 400, 5, { ...live, soft: true }),
      ...(S.figMarks === 'signs' ? [of('figWeight', 'weight', 30, 250, 5, live)] : []),
      seg('figColor', 'color', FIG_COLORS, 'c_'),
      mix(),
      h.toggle('figSnap', w('snap'), rebuild),
      ...(S.figSnap ? [of('figCell', 'cell', 20, 200, 5, live)] : []),
    ];
    return [[w('figures'), form, 'ink-form'], [w('points'), draw, 'ink-draw'], [w('moving'), [time, h.toggle('figBand', w('band'))], 'ink-move']];
  }
  const form = [
    of('pipeN', 'amount', 1, 80, 1),
    of('pipeThick', 'thick', 8, 100, 1, live),
    of('pipeTurn', 'bends', 0, 100, 1, part),
    h.seg('pipeSquare', [{ value: false, label: w('round') }, { value: true, label: w('square') }], { label: w('section') }),
    seg('pipeJoint', 'joint', PIPE_JOINTS, 'j_'),
    h.toggle('pipePots', w('pots'), undefined, true),
  ];
  const space = [of('pipeGrid', 'wide', 4, few ? 20 : 30, 1), of('pipeDeep', 'deep', 5, 200, 5, part), off('pipeFog', 0.35, 'fog', () => of('pipeFog', 'fog', 0, 100, 1, live))];
  const move = [time, ...(still ? [] : [of('pipeTogether', 'together', 1, 12, 1), seg('pipeEnd', 'end', PIPE_ENDS, 'e_')])];
  return [[w('pipes'), form, 'ink-form'], [w('look'), [seg('pipeLook', 'look', PIPE_LOOKS, 'l_'), h.toggle('pipeOne', w('one'))], 'ink-draw'], [w('space'), space, 'ink-depth'], [w('moving'), move, 'ink-move']];
}
