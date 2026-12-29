// Visuais prontos: gráfico, cores, luz e distorção já combinados. É só um ponto
// de partida: tudo o que cada um liga aparece nos controles e dá pra mexer.
import { FINISH_ZERO } from '../../core/finish.js';
import { SPACE } from './state.js';

/** As gavetas da lista, uma aberta por vez. Todo visual mora em uma só. */
export const LOOK_GROUPS = [
  ['paper', ['live', 'fan', 'kiri', 'quill', 'rip', 'pleat', 'mill', 'braid', 'ear', 'cut', 'fold', 'orb', 'ink', 'river', 'paint', 'bloom']],
  ['light', ['sun', 'galaxy', 'flare', 'tunnel', 'jump', 'optic', 'prism', 'split', 'show', 'burst', 'iris', 'eclipse', 'nebula', 'lens', 'dusk', 'ring', 'mass', 'gene', 'downtown', 'seal', 'rosette', 'sign']],
  ['liquid', ['acid', 'chrome', 'silk', 'melt', 'spikes', 'bubble', 'stain', 'ice', 'fluted', 'fever']],
  ['nature', ['north', 'storm', 'pour', 'thunder', 'pyre', 'frost', 'deep', 'night', 'urchin', 'tissue', 'glow', 'stone', 'age', 'range', 'signal', 'tide']],
  ['screen', ['loom', 'whirl', 'weave', 'tartan', 'dust', 'rain', 'lost', 'press', 'swing', 'chapel']],
];
export const groupOfLook = (id) => LOOK_GROUPS.find(([, l]) => l.includes(id))?.[0] || '';

/** [id, português, inglês, { chart, theme, fill, cell, opts, fx, space }] */
export const VISUALS = [
  ['sun', 'Anel de sol', 'Ring of sun', { chart: 'cosmos', theme: 'ameixa', opts: { cover: 'foot', form: 'disc', tall: 1.8, lean: 40, spin: 24, blur: 1.4 }, fx: { fChroma: 200, fGlow: 22, fHalo: 40, fStar: 30, fGrain: 24 } }],
  ['acid', 'Ácido', 'Acid', { chart: 'film', theme: 'ameixa', opts: { cover: 'foot', axis: false, bands: 7 }, fx: { fLiquid: 300, fLiquidN: 130, fChroma: 420, fGlow: 50, fHalo: 70, fGrain: 30 } }],
  ['dust', 'Virando pó', 'Turning to dust', { chart: 'cosmos', sample: 'states', theme: 'fachada', opts: { cover: 'foot', form: 'groups', colorBy: 'group' }, fx: { fMelting: 190, fMeltingN: 2, fChroma: 90, fGlow: 24, fGrain: 18 } }],
  ['rain', 'Escorrido', 'Dripping', { chart: 'cosmos', theme: 'jacquard', opts: { cover: 'top', form: 'disc', lean: 62, tall: 1.4, axis: false }, fx: { fSmear: 97, fSmearN: 170, fSmearTurn: -90, fStar: 24, fGlow: 24, fChroma: 90, fGrain: 26 } }],
  ['flare', 'Véu e clarão', 'Veil and flare', { chart: 'veils', theme: 'fachada', opts: { cover: 'foot', axis: false }, fx: { fStar: 90, fChroma: 420, fHalo: 40, fSoft: 10, fGrain: 34 } }],
  ['loom', 'Tear', 'Loom', { chart: 'micro', theme: 'ameixa', opts: { cover: 'foot', loupes: 0, gap: 0 }, fx: { fLoom: 90, fLoomN: 190, fComb: 120, fHalo: 60, fGlow: 40, fChroma: 40, fGrain: 14 } }],
  ['galaxy', 'Galáxia', 'Galaxy', { chart: 'cosmos', theme: 'cianotipo', opts: { cover: 'top', form: 'galaxy', tall: 2.4, lean: 34, blur: 2.4 }, fx: { fGlow: 34, fHalo: 30, fChroma: 260, fSoft: 10, fGrain: 26 } }],
  ['whirl', 'Redemoinho', 'Whirl', { chart: 'micro', theme: 'jacquard', opts: { cover: 'foot', loupes: 0 }, fx: { fSwirl: 340, fBulge: 40, fMelting: 60, fMeltingN: 2, fChroma: 260, fGlow: 20, fHalo: 24 } }],
  ['ice', 'Acrílico', 'Acrylic', { chart: 'crystal', theme: 'jacquard', opts: { cover: 'foot', glow: 0.8, axis: false, gap: 0.3, tall: 1.5 }, fx: { fChroma: 320, fStar: 40, fGlow: 10, fHalo: 30, fGrain: 30 } }],
  ['live', 'Papel vivo', 'Live paper', { chart: 'elastic', theme: 'brinquedo', opts: { cover: 'foot', figure: 'mix', axis: false }, cell: 26, fx: { fPaper: 110, fGrain: 46, fInk: 10, fRough: 50, fBoil: 24, fFps: 10 } }],
  ['orb', 'Planeta de pontos', 'Planet of dots', { chart: 'cosmos', theme: 'risografia', opts: { cover: 'top', form: 'sphere', tall: 1.7, lean: 22, blur: 0.7, weight: 2, zoom: 0.94 }, fx: { fMis: 60, fInk: 12, fGrain: 50, fPaper: 60, fRough: 30, fFps: 10 } }],
  ['fever', 'Interferência', 'Interference', { chart: 'moire', theme: 'jacquard', cell: 26, opts: { cover: 'foot', axis: false, weight: 0.8, split: 2.4 }, fx: { fLiquid: 120, fLiquidN: 220, fChroma: 70, fHalo: 30, fGrain: 24 } }],
  ['tunnel', 'Túnel', 'Tunnel', { chart: 'cosmos', theme: 'ameixa', opts: { cover: 'foot', form: 'tunnel', lean: 12, spin: 0, zoom: 1.3, blur: 2.6, tall: 1.6 }, fx: { fChroma: 520, fStar: 24, fGlow: 24, fHalo: 30, fGrain: 30 } }],
  ['fluted', 'Vidro canelado', 'Fluted glass', { chart: 'drops', theme: 'fachada', opts: { cover: 'foot' }, fx: { fRibGlass: 260, fRibN: 46, fRib: 10, fChroma: 160, fGlow: 40, fSoft: 14, fGrain: 24 } }],
  ['lost', 'Máquina perdida', 'Lost machine', { chart: 'mapscene', theme: 'cianotipo', opts: { cover: 'foot', values: false }, fx: { fPix: 3, fBits: 52, fTube: 40, fRib: 24, fRibN: 170, fHalo: 80, fChroma: 90, fTape: 60, fDust: 34, fGrain: 42, fFps: 12 } }],
  ['stain', 'Gel', 'Gel', { chart: 'gel', theme: 'gel', opts: { cover: 'top', values: false }, fx: { fMelt: 62, fSoft: 24, fHalo: 30, fBoil: 260, fWater: 30, fSat: 40, fGrain: 20, fFps: 4 } }],
  // segunda leva
  ['optic', 'Fibra óptica', 'Optical fiber', { chart: 'strands', theme: 'ameixa', opts: { cover: 'foot', strand: 'fan', tall: 1.05, sizeHi: 1.5, sheer: 1.1, zoom: 1.05 }, fx: { fChroma: 80, fGlow: 18, fHalo: 30, fStar: 16, fGrain: 16 } }],
  ['urchin', 'Eco', 'Echo', { chart: 'petals', sample: 'cities', theme: 'cianotipo', opts: { cover: 'foot', weight: 1.8, bend: 0.9, rills: 24, sheer: 1.1, zoom: 1.35, values: false, axis: false }, fx: { fSlice: 200, fSliceN: 18, fSliceTurn: 20, fSliceSpin: 90, fSliceZoom: 70, fSliceHue: 40, fGlow: 24, fHalo: 26, fGrain: 20 } }],
  ['silk', 'Seda', 'Silk', { chart: 'silk', theme: 'ameixa', opts: { cover: 'foot', axis: false, weight: 1.5, rills: 22, bend: 1.3 }, fx: { fChroma: 90, fHalo: 30, fGrain: 26 } }],
  ['ink', 'Tinta na água', 'Ink in water', { chart: 'smoke', theme: 'risografia', cell: 22, opts: { cover: 'foot', bend: 1.5, shine: 1.4 }, fx: { fGrain: 40, fPaper: 40, fChroma: 40 } }],
  ['nebula', 'Nebulosa', 'Nebula', { chart: 'smoke', theme: 'jacquard', cell: 16, opts: { cover: 'top', bend: 2.4, values: false, glow: 1.2 }, fx: { fChroma: 260, fStar: 30, fGlow: 20, fHalo: 20, fGrain: 34, fDust: 24 } }],
  ['chrome', 'Cromo líquido', 'Liquid chrome', { chart: 'chrome', theme: 'fachada', opts: { cover: 'foot', axis: false, bands: 7, melt: 2, bend: 1.6, split: 2 }, fx: { fLiquid: 90, fLiquidN: 90, fStar: 40, fHalo: 26, fGrain: 22 } }],
  ['iris', 'Íris', 'Iris', { chart: 'iris', sample: 'world', theme: 'jacquard', opts: { cover: 'foot', axis: false, tall: 1.2, bend: 0.7, folds: 14, zoom: 1.35 }, fx: { fChroma: 200, fSlice: 40, fSliceN: 9, fSliceZoom: 60, fGlow: 16, fHalo: 26, fGrain: 18 } }],
  ['eclipse', 'Eclipse', 'Eclipse', { chart: 'iris', sample: 'moon', theme: 'fachada', opts: { cover: 'top', axis: false, hole: 0.9, tall: 1.1, bend: 0, zoom: 1.05 }, fx: { fSoft: 6, fGlow: 24, fHalo: 40, fStar: 60, fChroma: 300, fGrain: 30 } }],
  ['bloom', 'Raio X de flor', 'Flower X-ray', { chart: 'petals', theme: 'gel', opts: { cover: 'foot', weight: 1.5, bend: 0.5, rills: 24, colorBy: 'value' }, fx: { fGrain: 22, fPaper: 30, fHalo: 20 } }],
  ['night', 'Flor da noite', 'Night flower', { chart: 'petals', sample: 'cities', theme: 'ameixa', opts: { cover: 'foot', weight: 2.2, bend: 1.4, rills: 30, sheer: 1.2, zoom: 1.7, panY: 0.1, values: false, axis: false }, fx: { fChroma: 200, fGlow: 22, fHalo: 34, fGrain: 20 } }],
  ['range', 'Serra de luz', 'Mountains of light', { chart: 'range', sample: 'cities', theme: 'jacquard', opts: { cover: 'foot', rills: 34, tall: 0.8, lean: 38, spin: 24, zoom: 1.5, shine: 1.4 }, fx: { fChroma: 150, fGlow: 20, fHalo: 30, fGrain: 22 } }],
  ['signal', 'Serra em pontos', 'Dotted mountains', { chart: 'range', sample: 'cities', theme: 'ameixa', opts: { cover: 'top', wall: 'rings', rills: 30, tall: 0.9, lean: 44, spin: 332, zoom: 1.5 }, fx: { fChroma: 90, fGlow: 20, fHalo: 30, fGrain: 24 } }],
  ['tissue', 'Lâmina de microscópio', 'Microscope slide', { chart: 'cells', theme: 'gel', opts: { cover: 'foot', tint: 2.2, bend: 1.8, zoom: 1.12 }, fx: { fSat: 60, fChroma: 60, fGrain: 18 } }],
  ['glow', 'Células acesas', 'Glowing cells', { chart: 'cells', theme: 'ameixa', opts: { cover: 'foot', bend: 2.6, glow: 1.4, gap: 0.4 }, fx: { fChroma: 280, fGlow: 34, fHalo: 40, fGrain: 24 } }],
  ['prism', 'Espectro', 'Spectrum', { chart: 'spectra', theme: 'ameixa', opts: { cover: 'foot', axis: false, bend: 1.6, weight: 0.8, blur: 0.7 }, fx: { fStar: 60, fChroma: 160, fGlow: 30, fHalo: 30, fGrain: 26 } }],
  ['river', 'Rio de dados', 'River of data', { chart: 'strands', theme: 'risografia', opts: { cover: 'foot', strand: 'river', weight: 1.3 }, fx: { fMis: 40, fGrain: 34, fPaper: 40, fInk: 10 } }],
  ['weave', 'Fatiado', 'Sliced', { chart: 'silk', theme: 'fachada', opts: { cover: 'foot', axis: false, weight: 1.6, rills: 26, bend: 1.5 }, fx: { fSlice: 420, fSliceN: 22, fSliceTurn: 72, fSliceHue: 60, fGlow: 24, fHalo: 26, fGrain: 24 } }],
  ['melt', 'Seda derretida', 'Melted silk', { chart: 'silk', theme: 'jacquard', opts: { cover: 'top', axis: false, weight: 2.4, folds: 9, rills: 40 }, fx: { fSmear: 70, fSmearN: 90, fSmearTurn: -90, fChroma: 180, fGlow: 24, fGrain: 26 } }],
  ['tide', 'Maré', 'Tide', { chart: 'cosmos', theme: 'cianotipo', opts: { cover: 'foot', form: 'wave', lean: 26, spin: 34, tall: 1.7, blur: 2.6, zoom: 1.35, weight: 1.3 }, fx: { fChroma: 260, fGlow: 26, fHalo: 30, fMelting: 30, fMeltingN: 2, fGrain: 24 } }],
  ['burst', 'Explosão', 'Burst', { chart: 'strands', sample: 'world', theme: 'jacquard', opts: { cover: 'foot', strand: 'burst', blur: 2.4, tall: 1.3, sizeHi: 2.2, sizeLo: 0.7, weight: 1.6, bend: 2, zoom: 1.25 }, fx: { fBulge: 20, fChroma: 200, fGlow: 18, fStar: 24, fHalo: 24, fGrain: 24 } }],
  // terceira leva: matéria e fenômeno
  ['jump', 'Hipersalto', 'Hyperjump', { chart: 'tunnel', theme: 'jacquard', opts: { cover: 'foot', rills: 22, bend: 1.4, zoom: 1.2, axis: false }, fx: { fChroma: 420, fStar: 40, fGlow: 24, fHalo: 30, fGrain: 24 } }],
  ['storm', 'Olho do furacão', 'Eye of the storm', { chart: 'vortex', theme: 'cianotipo', opts: { cover: 'top', hole: 0.5, lean: 48, zoom: 1.35, rills: 5, axis: false }, fx: { fChroma: 160, fGlow: 24, fHalo: 30, fGrain: 34 } }],
  ['north', 'Luz do norte', 'Northern lights', { chart: 'aurora', theme: 'ameixa', opts: { cover: 'foot', tall: 1.5, rills: 30, bend: 1.6, axis: false }, fx: { fChroma: 90, fGlow: 24, fSoft: 10, fHalo: 30, fGrain: 26 } }],
  ['seal', 'Selo holográfico', 'Hologram seal', { chart: 'holo', theme: 'fachada', opts: { cover: 'foot', split: 3, bend: 1.8, gap: 0.03, axis: false }, fx: { fStar: 30, fChroma: 80, fGlow: 16, fGrain: 18 } }],
  ['pour', 'Chuva de dados', 'Data rain', { chart: 'rain', theme: 'cianotipo', opts: { cover: 'top', rills: 2, tall: 1.6, axis: false }, fx: { fChroma: 120, fGlow: 34, fHalo: 60, fTube: 24, fGrain: 24 } }],
  ['tartan', 'Tartan de luz', 'Tartan of light', { chart: 'plaid', theme: 'jacquard', opts: { cover: 'foot', bend: 1.2, weight: 1.2, axis: false }, fx: { fLoom: 40, fLoomN: 160, fGlow: 20, fHalo: 24, fGrain: 26 } }],
  ['fan', 'Mil leques', 'A thousand fans', { chart: 'fans', theme: 'brinquedo', cell: 26, opts: { cover: 'foot', axis: false }, fx: { fPaper: 90, fGrain: 34 } }],
  ['pleat', 'Sanfona', 'Accordion', { chart: 'pleats', theme: 'fachada', cell: 24, opts: { cover: 'foot', axis: false, tall: 1.4, bend: 1.3 }, fx: { fPaper: 90, fGrain: 34 } }],
  ['mill', 'Cata-ventos', 'Pinwheels', { chart: 'pinwheels', theme: 'brinquedo', cell: 30, opts: { cover: 'top', axis: false, pull: 1.2 }, fx: { fPaper: 110, fGrain: 46, fInk: 10, fRough: 40, fBoil: 16, fFps: 10 } }],
  ['braid', 'Papel trançado', 'Woven paper', { chart: 'plait', theme: 'jacquard', cell: 26, opts: { cover: 'foot', axis: false }, fx: { fPaper: 90, fGrain: 34 } }],
  ['rip', 'Colagem rasgada', 'Torn collage', { chart: 'torn', theme: 'brinquedo', opts: { cover: 'top' }, fx: { fPaper: 110, fGrain: 46, fInk: 6, fRough: 12, fBoil: 16, fFps: 10 } }],
  ['ear', 'Orelha de livro', 'Dog-eared', { chart: 'corners', theme: 'risografia', cell: 28, opts: { cover: 'foot', axis: false }, fx: { fPaper: 110, fGrain: 46, fInk: 10, fRough: 40, fBoil: 16, fFps: 10 } }],
  ['quill', 'Papel enrolado', 'Rolled paper', { chart: 'quilling', theme: 'ameixa', cell: 30, opts: { cover: 'foot', axis: false }, fx: { fPaper: 90, fGrain: 34 } }],
  ['kiri', 'Kirigami', 'Kirigami', { chart: 'kirigami', theme: 'brinquedo', cell: 26, opts: { cover: 'foot', axis: false }, fx: { fPaper: 90, fGrain: 34 } }],
  ['cut', 'Papel em camadas', 'Layered paper', { chart: 'papercut', theme: 'brinquedo', opts: { cover: 'foot', rills: 12, tall: 2.2, bend: 1.6, axis: false }, fx: { fPaper: 60, fGrain: 26 } }],
  ['fold', 'Papel dobrado', 'Folded paper', { chart: 'facets', sample: 'cities', theme: 'fachada', opts: { cover: 'foot', bend: 2.2, tall: 1.5, axis: false }, fx: { fPaper: 60, fGrain: 26 } }],
  ['paint', 'Tinta fresca', 'Wet paint', { chart: 'drip', theme: 'brinquedo', opts: { cover: 'top', tall: 1.5, weight: 1.15, bend: 1.4, axis: false }, fx: { fLiquid: 40, fLiquidN: 60, fGrain: 18 } }],
  ['rosette', 'Rosácea', 'Rose window', { chart: 'kaleido', theme: 'jacquard', opts: { cover: 'foot', rills: 6, bend: 0.9, zoom: 1.2, axis: false }, fx: { fChroma: 160, fGlow: 20, fHalo: 26, fGrain: 20 } }],
  ['dusk', 'Lado da noite', 'Night side', { chart: 'planet', theme: 'fachada', opts: { cover: 'foot', zoom: 1.35, blur: 0.8, spin: 40, values: false }, fx: { fChroma: 90, fGlow: 20, fHalo: 34, fGrain: 30 } }],
  ['ring', 'Anel blindado', 'Armored ring', { chart: 'torus', theme: 'ameixa', opts: { cover: 'foot', tall: 1.9, lean: 34, zoom: 1.35, spin: 30, values: false }, fx: { fChroma: 140, fGlow: 24, fHalo: 34, fGrain: 20 } }],
  ['gene', 'Código genético', 'Genetic code', { chart: 'helix', theme: 'jacquard', opts: { cover: 'top', rills: 2, weight: 1.3, values: false, axis: false, spin: 18 }, fx: { fChroma: 180, fGlow: 24, fHalo: 34, fGrain: 24 } }],
  ['downtown', 'Centro à noite', 'Downtown at night', { chart: 'city', sample: 'cities', theme: 'fachada', opts: { cover: 'foot', tall: 1.1, zoom: 1.35, blur: 1.4, gap: 0.36, values: false }, fx: { fChroma: 70, fGlow: 30, fHalo: 40, fStar: 16, fGrain: 26 } }],
  ['press', 'Prensa de vinil', 'Pressed vinyl', { chart: 'vinyl', theme: 'ameixa', opts: { cover: 'foot', lean: 58, zoom: 1.5, bend: 1.6, axis: false }, fx: { fChroma: 140, fStar: 24, fGlow: 14, fGrain: 26 } }],
  ['swing', 'Harmonógrafo', 'Harmonograph', { chart: 'harmonic', theme: 'cianotipo', opts: { cover: 'foot', rills: 11, bend: 2.2, zoom: 1.35, values: false }, fx: { fChroma: 80, fGlow: 24, fHalo: 30, fGrain: 28 } }],
  ['spikes', 'Metal vivo', 'Living metal', { chart: 'ferro', theme: 'jacquard', opts: { cover: 'foot', gap: 0.05, tall: 1.9, zoom: 1.4, values: false }, fx: { fChroma: 120, fStar: 30, fGlow: 12, fHalo: 20, fGrain: 20 } }],
  ['lens', 'Fora de foco', 'Out of focus', { chart: 'bokeh', theme: 'ameixa', opts: { cover: 'foot', overlap: 1.7, blur: 0.8, split: 3, zoom: 1.35, values: false }, fx: { fChroma: 100, fGlow: 16, fHalo: 30, fGrain: 30 } }],
  ['mass', 'Peso no espaço', 'Weight in space', { chart: 'gravity', theme: 'jacquard', opts: { cover: 'foot', bend: 1.8, rills: 34, shine: 1.5, zoom: 1.2 }, fx: { fChroma: 140, fStar: 30, fGlow: 20, fHalo: 30, fGrain: 24 } }],
  ['bubble', 'Película de sabão', 'Soap film', { chart: 'soap', theme: 'ameixa', opts: { cover: 'foot', gap: 0.08, bend: 1.8, split: 2.2, zoom: 1.4 }, fx: { fStar: 24, fChroma: 90, fGlow: 12, fHalo: 20, fGrain: 16 } }],
  ['pyre', 'Fogueira', 'Bonfire', { chart: 'flames', theme: 'ameixa', opts: { cover: 'top', bend: 1.8, tall: 1.2, values: false, axis: false }, fx: { fChroma: 120, fGlow: 24, fHalo: 40, fGrain: 30 } }],
  ['thunder', 'Tempestade', 'Thunderstorm', { chart: 'bolts', theme: 'fachada', opts: { cover: 'foot', rills: 7, shine: 1.6, values: false, axis: false }, fx: { fStar: 34, fChroma: 120, fGlow: 24, fHalo: 40, fGrain: 34 } }],
  ['deep', 'Fundo do mar', 'Deep sea', { chart: 'jelly', theme: 'ameixa', opts: { cover: 'foot', tall: 1.8, bend: 1.5, zoom: 1.45, values: false }, fx: { fChroma: 100, fGlow: 24, fSoft: 6, fHalo: 30, fGrain: 24 } }],
  ['stone', 'Pedra cortada', 'Cut stone', { chart: 'agate', theme: 'gel', opts: { cover: 'foot', rills: 30, bend: 1.8, values: false }, fx: { fChroma: 40, fStar: 14, fGrain: 16 } }],
  ['age', 'Anéis do tempo', 'Rings of time', { chart: 'trunk', theme: 'brinquedo', opts: { cover: 'foot', bend: 2.2, zoom: 1.5, hole: 0.12, axis: false, values: false }, fx: { fPaper: 50, fInk: 12, fGrain: 34 } }],
  ['split', 'Luz partida', 'Split light', { chart: 'prisma', theme: 'jacquard', opts: { cover: 'foot', tall: 1.6, rills: 12, values: false }, fx: { fChroma: 120, fStar: 34, fGlow: 24, fHalo: 34, fGrain: 24 } }],
  ['show', 'Show de laser', 'Laser show', { chart: 'lasers', theme: 'ameixa', opts: { cover: 'top', tall: 1.8, weight: 1.4, shine: 1.6, values: false }, fx: { fStar: 40, fChroma: 140, fGlow: 24, fSoft: 8, fHalo: 34, fGrain: 26 } }],
  ['sign', 'Letreiro', 'Neon sign', { chart: 'neon', theme: 'ameixa', opts: { cover: 'foot', weight: 1.2, blur: 1.6, hole: 0.18 }, fx: { fChroma: 90, fStar: 24, fGlow: 20, fHalo: 40, fGrain: 26 } }],
  ['frost', 'Geada', 'Frost', { chart: 'flakes', theme: 'cianotipo', opts: { cover: 'foot', bend: 1.5, weight: 0.8, zoom: 1.35, values: false }, fx: { fChroma: 80, fStar: 20, fGlow: 20, fHalo: 24, fGrain: 24 } }],
  ['chapel', 'Capela', 'Chapel', { chart: 'vitral', theme: 'jacquard', opts: { cover: 'foot', weight: 1.4, bend: 1.8, glow: 1.5, values: false }, fx: { fChroma: 60, fStar: 20, fGlow: 20, fHalo: 30, fGrain: 20 } }],
];
/** Troca o visual inteiro e deixa os dados, os textos e o formato como estão. */
export function wear(S, id) {
  const v = VISUALS.find((x) => x[0] === id)?.[3];
  if (!v) return S;
  return Object.assign(S, FINISH_ZERO, {
    look: id,
    chart: v.chart, opts: structuredClone(v.opts || {}), fill: v.fill || 'auto', cell: v.cell || 16, crisp: true, live: true, motion: 'none', seconds: 10,
    space: { ...SPACE, ...v.space }, ...v.fx,
  });
}
