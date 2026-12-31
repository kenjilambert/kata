// Como cada efeito chega na Câmera. No Studio ele nasce pra encher um pôster;
// com alguém na frente ele precisa deixar ver quem é: quem desenha do zero
// passa a seguir a imagem, e as peças grandes encolhem. Tudo continua no
// Ajustar: daqui sai só o ponto de partida.
import { FX, paramIndex } from '../studio/effects.js';

// o que muda em cada efeito: { controle: valor }, `_m` é a força e `c` o centro
const FIT = {
  cuts: { force: 35 }, tunnel: { n: 4, step: 86, turn: 5 }, window: { count: 2, out: 1 }, echo: { count: 3, dist: 12 }, swirl: { amt: 16 }, flow: { amt: 7 }, lens: { amt: 34 },
  relief: { count: 14, amt: 42 }, contour: { n: 6, soft: 4 }, glass: { n: 30, amt: 34 }, petals: { n: 64, k: 30 }, facets: { n: 34 }, mural: { n: 26 }, plates: { n: 22, amt: 34 },
  fan: { amt: 26, turn: 8 }, rings: { amt: 20 }, comb: { amt: 16, gap: 60 }, follow: { amt: 70 }, crystal: { size: 45, _m: 62 }, chladni: { m: 8, q: 13, grain: 2, pull: 160, _m: 64 },
  twigs: { back: 1, c: [0, 0] }, land: { back: 1, line: 24, sun: 0, sky: 0, high: 60 }, tissue: { size: 34, core: 30, pull: 100 }, threads: { count: 96, thick: 62, spread: 120, amt: 40, back: 1, pull: 100 }, coral: { size: 34, pull: 100 }, marble: { size: 60, pull: 88 },
  hole: { size: 20, pull: 70, c: [58, -62] }, julia: { photo: 230 }, hyper: { zoom: 200 }, magic: { photo: 46 }, penrose: { deep: 8, line: 3 }, moire: { n: 60, fat: 70 },
  insets: { count: 5, base: 9, size: 62 }, shatter: { move: 45, spin: 25 }, rawsound: { echo: 14, skip: 12, slip: 6 }, mosh: { amt: 11, size: 7 }, eachway: { amt: 26, trail: 45 }, smear: { amt: 35 },
  blocks: { count: 66, high: 36 }, tiles: { count: 12, depth: 3, detail: 90 }, quads: { n: 6, lv: 4, thr: 9 }, sort: { len: 22 }, slices: { n: 14, amt: 18 }, vitral: { n: 48, lead: 12 }, bands: { cell: 15 }, swell: { n: 56, amt: 62 },
  felt: { count: 130, color: 2, fill: 36 }, loom: { count: 170, shift: 60 }, knit: { count: 104 }, crayon: { amt: 34, edge: 80 }, patchy: { amt: 30 }, aqua: { spread: 60, wash: 25 }, misreg: { amt: 160 }, bleed: { amt: 42 }, wobble: { amt: 70 }, liquid: { amt: 70, size: 170 }, dissolve: { amt: 110, cover: 42 }, elastic: { amt: 80 }, reveal: { count: 34, low: 62 }, reflect: { line: 24 }, flatink: { calm: 46, line: 60 }, optic: { count: 30, pull: 190 }, aberr: { amt: 200 }, cmyk: { size: 8 },
  weave: { n: 24, off: 16 }, tear: { amt: 20 }, shards: { size: 14, amt: 24, turn: 7 }, persp: { x: 28, y: -17 }, toy: { count: 64 }, deadlcd: { leak: 45, bars: 14, crack: 60 },
  pixweave: { from: 0, count: 170, flat: 0 }, circuit: { from: 0, count: 260, size: 6, fill: 50, mesh: 14 }, chips: { from: 0, count: 90 }, bandglass: { from: 0, count: 30, ribs: 90, vary: 40, edge: 30, flow: 60, sub: 8 }, chunks: { from: 0, rows: 150, long: 3, see: 92, grow: 16, rest: 12, gap: 14 }, trail: { rows: 34 }, gradstairs: { from: 0, count: 22, slip: 7, luck: 8 }, plaidlines: { from: 0, count: 230 }, emberland: { from: 0, count: 2, fall: 0 }, inkmaps: { from: 0, panels: 1, count: 220 }, patches: { count: 24, amt: 16 }, leadglass: { form: 3 }, glints: { base: 78, lit: 18 },
  lightribs: { ribs: 120, block: 64, soft: 34 }, stepcols: { count: 56, shift: 14, blur: 12, side: 12 }, barrow: { rows: 96 }, runs: { rows: 110, long: 5, slip: 12 }, pixwall: { count: 84, line: 3, jit: 10, grain: 20 }, outgrow: { px: 130 }, thermal: { soft: 16 }, strata: { count: 40, amt: 16, split: 40 }, recolor: { count: 40, amt: 14 }, softpix: { count: 110, tones: 5 }, etch: { rings: 90 },
  crt: { size: 5 }, sheen: { pull: 100, lit: 58 }, matter: { pull: 80 }, glyphs: { count: 92, pull: 100 }, surface: { size: 60, pull: 78 }, rails: { back: 1, pull: 120 }, squig: { n: 84 }, ridge: { n: 84 }, melt: { amt: 34 }, polar: { inv: 0 }, shuffle: { amt: 35 }, bits: { _m: 55 },
};
// pronto → { efeito: { controle: valor } }
const FIT_STYLE = {
  tiles: { tiles: { count: 14, detail: 90 } }, maze: { tunnel: { n: 4, step: 86, turn: 5 } }, iconglass: { relief: { count: 12, amt: 40 }, dither: { size: 8 } }, quads: { quads: { n: 6, thr: 9 } }, blocks: { blocks: { count: 78, high: 36 } },
  type: { dither: { size: 20 } }, vitral: { vitral: { n: 48, lead: 12 } }, blobs: { grad: { amt: 34 }, dither: { size: 9 } }, triple: { echo: { count: 3, dist: 9 }, split: { amt: 24 } }, topo: { contour: { n: 7, soft: 4 } }, glass: { glass: { n: 26, amt: 32 } },
  flow: { flow: { amt: 7 } }, slices: { slices: { n: 12, amt: 18, zoom: 15 } }, bloom: { petals: { n: 70, k: 32 }, dither: { dot: 2 } }, swell: { swell: { n: 56, amt: 62 } }, papers: { papers: { n: 7, soft: 34, wave: 24 } }, bands: { bands: { cell: 14 } },
  hole: { hole: { size: 20, pull: 70, c: [58, -62] } }, hyper: { hyper: { zoom: 180 } }, band: { hyper: { zoom: 160 } }, julia: { julia: { photo: 230 } }, moire: { moire: { n: 64, fat: 70 } }, magic: { magic: { photo: 46 } }, penrose: { penrose: { deep: 8, line: 3, fill: 0 } },
  airnum: { flap: { cell: 17, lit: 200, col: 1 } }, airport: { flap: { cell: 20, wrong: 4 } }, toybig: { toy: { count: 48 } }, toykata: { toy: { count: 76 } }, woodwall: { tilt: { cell: 12 } }, sort: { sort: { len: 22 } }, camo: { camo: { size: 60 } },
  torn: { matter: { order: 1, pull: 76 } }, inkwater: { matter: { pull: 76 } }, roots: { matter: { pull: 74 } }, bubbles: { matter: { pull: 76 } }, fur: { matter: { pull: 80 } }, drips: { matter: { pull: 74 } }, lichen: { matter: { pull: 76 } }, plaid: { matter: { pull: 78 } }, mazeink: { matter: { pull: 84, laps: 2 } },
  felt: { felt: { count: 130, fill: 45 } }, feltphoto: { felt: { count: 140 } }, feltsteps: { felt: { count: 130, fill: 45 } }, feltsquares: { felt: { count: 130, fill: 45 } }, felticons: { felt: { count: 84, color: 2, fill: 36 } }, knitbig: { knit: { count: 66, warp: 50 } },
  acidpic: { liquid: { amt: 70, size: 170 }, aberr: { amt: 260 } }, dissolvepic: { dissolve: { amt: 110, cover: 42 } }, elasticpic: { elastic: { amt: 80 } }, gelpic: { bleed: { amt: 42 }, wobble: { amt: 90 } }, crayonpic: { crayon: { amt: 34, edge: 80 } }, aquapic: { aqua: { spread: 60, wash: 25 } }, risopic: { misreg: { amt: 160 }, patchy: { amt: 16 } },
  revealpic: { reveal: { count: 34, low: 62 } }, flatpic: { flatink: { calm: 46, line: 60 } }, floorpic: { reflect: { line: 24 } }, opspiral: { optic: { count: 24, pull: 190, _m: 62 } }, opwell: { optic: { count: 34, pull: 190, _m: 58 } }, opburst: { optic: { count: 24, pull: 190, _m: 62 } }, opfans: { optic: { count: 40, pull: 190 } }, opcubes: { optic: { count: 40, pull: 200, _m: 56 } }, opweave: { optic: { count: 40, pull: 190 } },
  worn: { press: { cut: 46 } }, crt: { crt: { size: 5 } },
};
// a camada de cima dos prontos de duas imagens
const FIT_OVER = { swap: { zoom: 120 }, double: { zoom: 135 } };

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) / 255);
  return r * 0.299 + g * 0.587 + b * 0.114;
};
/** No fundo escuro a tinta clara cai no que está claro: senão o rosto sai em negativo. */
function light(fx, dark) {
  const at = paramIndex(fx.id, fx.id === 'press' ? 'flip' : 'pull');
  if (fx.id === 'press') fx.v[at] = dark ? 1 : 0;
  else if (fx.id === 'surface' || fx.id === 'glyphs') fx.v[at] = Math.abs(fx.v[at]) * (dark ? -1 : 1);
}
/**
 * Ajusta efeitos já copiados pra imagem ao vivo.
 * @param {object[]} stack
 * @param {{ bg: string }} palette
 * @param {string} [style] o pronto de onde eles vieram
 */
export function forCamera(stack, palette, style = '') {
  for (const fx of stack) {
    const def = FX[fx.id];
    if (!def) continue;
    const fit = { ...FIT_STYLE[style]?.[fx.id] };
    const own = style && !['sheen', 'glyphs', 'surface', 'rails', 'pixweave', 'circuit', 'chips', 'inkmaps', 'plaidlines', 'patches', 'leadglass', 'bandglass', 'gradstairs', 'glints', 'chunks', 'emberland'].includes(fx.id) ? {} : FIT[fx.id];
    for (const [k, v] of Object.entries({ ...own, ...fit })) {
      if (k === '_m') fx.m = v;
      else if (k === 'c') fx.c = [...v];
      else {
        const i = def.p.findIndex((p) => p.k === k);
        if (i >= 0) fx.v[i] = v;
      }
    }
    light(fx, lum(palette.bg) < 0.45);
  }
  return stack;
}
export const overForCamera = (over, style) => (over ? { ...over, ...FIT_OVER[style] } : null);
/** Trocou de tema: só o lado da tinta acompanha, o resto que a pessoa mexeu fica. */
export const followTheme = (stack, palette) => stack.forEach((fx) => FX[fx.id] && light(fx, lum(palette.bg) < 0.45));
