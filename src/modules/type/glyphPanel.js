// Os controles da letra só: o desenho geral, e o bloco escolhido na imagem.
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createDial } from '../../ui/controls/dial.js';
import { createButton } from '../../ui/controls/button.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { fresh } from '../../core/shuffle.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { FILLS, FILL_IDS, DRAWN, KATA_IDS, FORMS, LINE_STYLES, GLYPH_ZERO, GLYPH_RANGES, drawBlock, createGlyph } from './glyph.js';

const row = (...els) => {
  const d = document.createElement('div');
  d.className = 'ob-dock-row';
  d.append(...els);
  return d;
};
const hint = (text) => Object.assign(document.createElement('p'), { className: 'control-hint', textContent: text });

export function createGlyphPanel({ S, tl, palette, plan, changed, redo, focus }) {
  let sel = null;
  const now = () => (sel === null ? null : plan().cells.find((c) => c.id === sel) || null);
  const art = (paint) => {
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 60, className: 'is-color' });
    Object.assign(c.style, { width: '30px', height: '30px', display: 'block' });
    paint(c.getContext('2d'));
    return c;
  };
  const opts = () => ({ ...S, palette: palette(), gDot: 100, gLine: 60 });
  // a miniatura começa pela cor mais clara: o desenho aparece em qualquer paleta
  const lit = () => {
    const lum = (h) => { const v = parseInt(h.slice(1), 16); return (v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11; };
    const cs = palette().colors.map((h, i) => [i, lum(h)]).sort((a, b) => b[1] - a[1]).map(([i]) => i);
    return [cs[0], ...cs.slice(1).reverse(), ...cs, ...cs].slice(0, 4);
  };
  const swatch = (cell) => art((g) => drawBlock(g, { r: 0, q: 0, seed: 5, c: cell.c || lit(), ...cell }, 60, opts()));
  // as formas do Kata, com o nome que elas têm no Azulejo
  const kataDefs = Object.fromEntries(KATA_IDS.map((k) => [k, SHAPES[k.slice(2)]]));
  const shapes = (label, value, draw, set) => {
    const { el } = createShapeToggleGrid({ label, shapes: kataDefs, value: [value], forms: false, art: draw, onChange: ([k]) => k && set(k) });
    el.querySelector('.is-how')?.remove();
    return el;
  };
  // creme no escuro, igual à grade de formas das outras abas
  const plainArt = (k) => swatch({ f: 'sq', p: k, c: ['#262622', '#f1eec0', '#262622', '#f1eec0'] });
  const KATA_START = ['quarterCircle', 'disc', 'triangle', 'diamond', 'leafs', 'bowtie', 'arch', 'clover'].map((k) => 'k_' + k).filter((k) => KATA_IDS.includes(k));
  const kept = {}; // o que estava escolhido em cada lado, pra voltar igual
  // quais entram na mistura: as duas grades somam na mesma lista
  const fillGrids = () => {
    const now = S.gFills.split(' ').filter(Boolean);
    const mine = { kata: now.filter((k) => KATA_IDS.includes(k)), drawn: now.filter((k) => DRAWN.includes(k)) };
    for (const w of ['kata', 'drawn']) if (mine[w].length) kept[w] = mine[w];
    const from = !mine.drawn.length ? 'kata' : !mine.kata.length ? 'drawn' : 'both';
    const side = (w) => kept[w] || (w === 'kata' ? KATA_START : GLYPH_ZERO.gFills.split(' '));
    const pickFrom = createSegmented({ label: tl('gFrom'), options: ['kata', 'drawn', 'both'].map((v) => ({ value: v, label: tl('gf_' + v) })), value: from, onChange: (v) => { S.gFills = [...(v === 'drawn' ? [] : side('kata')), ...(v === 'kata' ? [] : side('drawn'))].join(' '); redo(); } }).el;
    const part = (label, ids, more) => createShapeToggleGrid({ label, ...more, value: S.gFills.split(' ').filter((k) => ids.includes(k)), forms: false, how: [tl('gOne'), tl('gMany')], art: ids === KATA_IDS ? plainArt : (k) => swatch({ f: 'sq', p: k }), onChange: (v) => {
      const next = [...S.gFills.split(' ').filter((k) => k && !ids.includes(k)), ...v];
      S.gFills = (next.length ? next : ['flat']).join(' ');
      changed();
    } }).el;
    return [pickFrom, ...(from === 'drawn' ? [] : [part(tl('gKata'), KATA_IDS, { shapes: kataDefs })]), ...(from === 'kata' ? [] : [part(tl('gFills'), DRAWN, { shapes: Object.fromEntries(DRAWN.map((k) => [k, {}])), names: (k) => tl('gp_' + k) })])];
  };
  const slide = (key, rebuild) =>
    createSlider({ label: tl(key), min: GLYPH_RANGES[key][0], max: GLYPH_RANGES[key][1], step: 1, value: S[key], def: GLYPH_ZERO[key], formatValue: (v) => (['gWaves', 'gCoils', 'gDeco'].includes(key) ? String(v) : `${v}%`), onChange: (v) => { const flip = rebuild && !S[key] !== !v; S[key] = v; flip ? redo() : changed(); } }).el;
  const one = (label, keys, value, draw, name, set) => {
    const { el } = createShapeToggleGrid({ label, shapes: Object.fromEntries(keys.map((k) => [k, {}])), value: [value], forms: false, art: draw, names: name, onChange: ([k]) => set(k) });
    el.querySelector('.is-how')?.remove();
    return el;
  };
  const set = (o) => {
    S.gCells[sel] = { ...(S.gCells[sel] || {}), ...o };
    redo();
  };
  const volume = () => [slide('gDepth', true), ...(S.gDepth ? [createDial({ label: tl('gAng'), min: 0, max: 355, step: 5, value: S.gAng, def: GLYPH_ZERO.gAng, onChange: (v) => ((S.gAng = v), changed()) }).el] : []), slide('gDeco', true), ...(S.gDeco ? [slide('gDecoSize')] : [])];
  const more = () => createButton({ label: tl('gMore'), onClick: () => ((S.seed = 1 + (S.seed * 7 + 13) % 996), changed()) }).el;
  // cores por letra: 0 deixa a paleta inteira pra todas
  const own = () => createStepper({ label: tl('gOwn'), min: 0, max: 8, step: 1, value: S.gOwn, onChange: (v) => { const flip = !S.gOwn !== !v; S.gOwn = v; if (flip && S.mode === 'block') redo(); else changed(); } }).el;
  const uses = (...ids) => String(S.gFills).split(' ').concat(Object.values(S.gCells).map((c) => c.p)).some((k) => ids.includes(k));

  return {
    selected: () => (S.mode === 'block' && sel !== null ? sel : null),
    drop: () => (sel = null),
    pick(id) {
      sel = id === sel ? null : id;
      redo();
      if (sel !== null) focus();
    },
    look() {
      if (S.mode === 'bars') {
        const count = (key) => createStepper({ label: tl(key), min: GLYPH_RANGES[key][0], max: GLYPH_RANGES[key][1], step: 1, value: S[key], onChange: (v) => ((S[key] = v), changed()) }).el;
        return [createButton({ label: tl('gMore'), onClick: () => ((S.seed = 1 + (S.seed * 7 + 13) % 996), changed()) }).el, count('gRows'), count('gPitch'), slide('gStretch'), slide('gFat'), slide('gThin'), slide('gRun'), slide('gTone'), slide('gLoose'), slide('gSplit'), slide('gRib'), slide('gBack'), slide('gMiss')];
      }
      if (S.mode === 'stroke') {
        const mini = createGlyph();
        const style = one(tl('gStyle'), LINE_STYLES, S.gStyle, (k) => art((g) => mini.paint(g, 60, 60, { ...opts(), mode: 'stroke', gStyle: k, text: 'S', size: 108, gWide: 34, gBands: k === 'cloud' ? 1 : 3, gCoils: 16, gDepth: 0, gDeco: 0, gWavy: 0, motion: 'none', amount: 0, align: 'center' }, 0, 1, false)), (k) => tl('gs_' + k), (k) => ((S.gStyle = k), redo()));
        const st = S.gStyle;
        const mix = createToggleSwitch({ label: tl('gMix'), value: S.gMix, onChange: (v) => ((S.gMix = v), redo()) }).el;
        const even = createToggleSwitch({ label: tl('gEven'), value: S.gEven, onChange: (v) => ((S.gEven = v), changed()) }).el;
        if (S.gMix) return [mix, more(), own(), even, slide('gWide'), slide('gDeco', true), ...(S.gDeco ? [slide('gDecoSize')] : [])];
        return [
          mix,
          style,
          own(),
          even,
          slide('gWide'),
          createStepper({ label: tl('gBands'), min: 1, max: 9, step: 1, value: S.gBands, onChange: (v) => ((S.gBands = v), changed()) }).el,
          ...(st === 'spring' ? [slide('gCoils')] : []),
          ...(st === 'pixel' ? [createStepper({ label: tl('gPix'), min: 2, max: 20, step: 1, value: S.gPix, onChange: (v) => ((S.gPix = v), changed()) }).el, slide('gLoose2'), slide('gPlot')] : []),
          ...(st === 'cloud' || st === 'beads' || st === 'pixel' ? [] : [slide('gWavy', true), ...(S.gWavy ? [slide('gWaves')] : [])]),
          ...(st === 'bands' ? [createToggleSwitch({ label: tl('gRound'), value: S.gRound, onChange: (v) => ((S.gRound = v), changed()) }).el] : []),
          ...volume(),
        ];
      }
      const again = more();
      const see = createToggleSwitch({ label: tl('gSee'), value: S.gClear > 0, onChange: (v) => ((S.gClear = v ? 70 : 0), (sel = null), redo()) }).el;
      // peça transparente: as outras escolhas de desenho não valem
      if (S.gClear) return [again, see, own(), slide('gClear'), slide('gPill'), slide('gSoft'), slide('gShade'), slide('gFull')];
      return [
        createButton({ label: tl('gMore'), onClick: () => ((S.seed = 1 + (S.seed * 7 + 13) % 996), changed()) }).el,
        see,
        createToggleSwitch({ label: tl('gBig'), value: S.gBig, onChange: (v) => ((S.gBig = v), (sel = null), redo()) }).el,
        own(),
        ...(S.gOwn ? [createToggleSwitch({ label: tl('gNear'), value: S.gNear, onChange: (v) => ((S.gNear = v), changed()) }).el] : []),
        ...fillGrids(),
        ...(uses(...DRAWN) || S.gMini ? [slide('gFine')] : []),
        ...(uses('grain', 'glow', 'arc', 'donut', 'gem') ? [slide('gSoft'), slide('gDot')] : []),
        ...(uses('arcs', 'fan', 'rings', 'star') ? [slide('gLine')] : []),
        slide('gMini'),
        slide('gGap'),
        slide('gCard'),
        ...volume(),
      ];
    },
    block() {
      if (S.gClear) return [];
      const c = now();
      const all = Object.keys(S.gCells).length ? [createButton({ label: tl('gBackAll'), onClick: () => ((S.gCells = {}), (sel = null), redo()) }).el] : [];
      if (!c) return [hint(tl('gPick')), ...all];
      const els = [one(tl('gForm'), FORMS, c.f, (k) => (k === 'none' ? art((g) => ((g.strokeStyle = '#f1eec0'), (g.globalAlpha = 0.5), (g.lineWidth = 3), g.strokeRect(6, 6, 48, 48))) : swatch({ f: k, p: 'flat' })), (k) => tl('gf_' + k), (k) => set({ f: k }))];
      if (c.f === 'none') return [...els, row(createButton({ label: tl('gDone'), onClick: () => ((sel = null), redo()) }).el, ...all)];
      if (!['sq', 'disc'].includes(c.f)) els.push(createStepper({ label: tl('gTurn'), min: 0, max: 3, step: 1, value: c.r, formatValue: (v) => `${v * 90}°`, onChange: (v) => set(FILLS[c.p]?.[1] ? { r: v, q: v } : { r: v }) }).el);
      const wear = (k) => swatch({ f: c.f, r: c.r, q: FILLS[k][1] ? c.r : 0, p: k, c: c.c });
      const put = (k) => set({ p: k, q: FILLS[k][1] ? c.r : 0 });
      els.push(shapes(tl('gKata'), c.p, wear, put), one(tl('gFill'), DRAWN, c.p, wear, (k) => tl('gp_' + k), put));
      if (c.p !== 'flat') els.push(createStepper({ label: tl('gSpin'), min: 0, max: 3, step: 1, value: c.q, formatValue: (v) => `${v * 90}°`, onChange: (v) => set({ q: v }) }).el);
      // uma fileira de cores pra cada cor que o desenho usa
      const pal = palette();
      const tones = [...pal.colors, pal.bg];
      for (let i = 0; i < (FILLS[c.p]?.[0] || 1); i++) {
        const label = FILLS[c.p][0] > 1 ? `${tl('gColor')} ${i + 1}` : tl('gColor');
        const { el } = createShapeToggleGrid({ label, shapes: Object.fromEntries(tones.map((_, k) => [String(k), {}])), value: [String(Math.min(tones.length - 1, c.c[i] ?? 0))], forms: false, art: (k) => art((g) => ((g.fillStyle = tones[k]), g.fillRect(0, 0, 60, 60))), names: (k) => `${label}: ${+k + 1}`, onChange: ([k]) => { const list = [...c.c]; list[i] = +k; set({ c: list, own: true }); } });
        el.querySelector('.is-how')?.remove();
        els.push(el);
      }
      const any = () => Math.floor(Math.random() * 99);
      els.push(
        row(
          createButton({ label: tl('gShuffle'), onClick: () => { const p = fresh('type-block', FILL_IDS.filter((k) => c.f === 'pie' || !FILLS[k][1])); set({ p, q: FILLS[p][1] ? c.r : any() % 4, c: [0, 1, 2, 3].map((k) => (any() + k) % pal.colors.length), own: false }); } }).el,
          createButton({ label: tl('gDone'), onClick: () => ((sel = null), redo()) }).el
        )
      );
      els.push(row(...(S.gCells[sel] ? [createButton({ label: tl('gUndo'), onClick: () => (delete S.gCells[sel], redo()) }).el] : []), ...all));
      return els;
    },
    roll() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      sel = null;
      S.gCells = {};
      S.gStyle = S.mode === 'stroke' ? fresh('type-stroke', LINE_STYLES) : S.gStyle;
      S.gFills = pick([GLYPH_ZERO.gFills, KATA_START.join(' '), KATA_START.slice(0, 5).join(' ') + ' grain arc bands', KATA_IDS.filter(() => Math.random() < 0.4).join(' ') || KATA_START.join(' '), 'bands arc target petals curve sun gem pies', 'grain arc glow gem donut', 'flat bands curve petals spark', 'arcs fan rings star flat', FILL_IDS.join(' ')]);
      S.gClear = S.mode === 'block' && Math.random() < 0.22 ? pick([50, 70, 90]) : 0;
      S.gPill = pick([100, 100, 60, 20]);
      S.gFull = pick([0, 0, 40]);
      S.gMini = pick([0, 0, 30, 60]);
      S.gBig = Math.random() < 0.3;
      S.gOwn = pick([0, 0, 3, 4]);
      S.gNear = Math.random() < 0.5;
      S.gGap = pick([0, 0, 0, 6]);
      S.gFine = pick([20, 45, 70]);
      S.gSoft = pick([30, 55, 90]);
      S.gWide = pick([26, 34, 42]);
      S.gBands = pick([2, 3, 4, 6]);
      S.gWavy = pick([0, 0, 0, 40]);
      S.gDepth = pick([0, 0, 40, 80]);
      S.gAng = pick([45, 135, 225, 315]);
      S.gDeco = pick([0, 6, 14]);
    },
  };
}
