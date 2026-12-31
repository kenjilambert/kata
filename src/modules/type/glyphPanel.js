// Os controles da letra só: o desenho geral, e o bloco escolhido na imagem.
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createDial } from '../../ui/controls/dial.js';
import { createButton } from '../../ui/controls/button.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { fresh } from '../../core/shuffle.js';
import { FILLS, FILL_IDS, FORMS, LINE_STYLES, GLYPH_ZERO, GLYPH_RANGES, drawBlock, createGlyph } from './glyph.js';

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
  const swatch = (cell) => art((g) => drawBlock(g, { r: 0, q: 0, seed: 5, c: [0, 1, 2, 3], ...cell }, 60, opts()));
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
      if (S.mode === 'stroke') {
        const mini = createGlyph();
        const style = one(tl('gStyle'), LINE_STYLES, S.gStyle, (k) => art((g) => mini.paint(g, 60, 60, { ...opts(), mode: 'stroke', gStyle: k, text: 'S', size: 108, gWide: 34, gBands: k === 'cloud' ? 1 : 3, gCoils: 16, gDepth: 0, gDeco: 0, gWavy: 0, motion: 'none', amount: 0, align: 'center' }, 0, 1, false)), (k) => tl('gs_' + k), (k) => ((S.gStyle = k), redo()));
        const st = S.gStyle;
        return [
          style,
          slide('gWide'),
          createStepper({ label: tl('gBands'), min: 1, max: 9, step: 1, value: S.gBands, onChange: (v) => ((S.gBands = v), changed()) }).el,
          ...(st === 'spring' ? [slide('gCoils')] : []),
          ...(st === 'cloud' || st === 'beads' ? [] : [slide('gWavy', true), ...(S.gWavy ? [slide('gWaves')] : [])]),
          ...(st === 'bands' ? [createToggleSwitch({ label: tl('gRound'), value: S.gRound, onChange: (v) => ((S.gRound = v), changed()) }).el] : []),
          ...volume(),
        ];
      }
      const more = createButton({ label: tl('gMore'), onClick: () => ((S.seed = 1 + (S.seed * 7 + 13) % 996), changed()) }).el;
      const see = createToggleSwitch({ label: tl('gSee'), value: S.gClear > 0, onChange: (v) => ((S.gClear = v ? 70 : 0), (sel = null), redo()) }).el;
      // peça transparente: as outras escolhas de desenho não valem
      if (S.gClear) return [more, see, slide('gClear'), slide('gPill'), slide('gSoft'), slide('gShade'), slide('gFull')];
      return [
        createButton({ label: tl('gMore'), onClick: () => ((S.seed = 1 + (S.seed * 7 + 13) % 996), changed()) }).el,
        see,
        createShapeToggleGrid({ label: tl('gFills'), shapes: Object.fromEntries(FILL_IDS.map((k) => [k, {}])), value: S.gFills.split(' '), forms: false, how: [tl('gOne'), tl('gMany')], art: (k) => swatch({ f: 'sq', p: k }), names: (k) => tl('gp_' + k), onChange: (v) => ((S.gFills = v.join(' ')), changed()) }).el,
        slide('gFine'),
        ...(uses('grain', 'glow', 'arc', 'donut', 'gem') ? [slide('gSoft'), slide('gDot')] : []),
        ...(uses('arcs', 'fan', 'rings', 'star') ? [slide('gLine')] : []),
        slide('gMini'),
        slide('gGap'),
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
      els.push(one(tl('gFill'), FILL_IDS, c.p, (k) => swatch({ f: c.f, r: c.r, q: FILLS[k][1] ? c.r : 0, p: k, c: c.c }), (k) => tl('gp_' + k), (k) => set({ p: k, q: FILLS[k][1] ? c.r : 0 })));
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
      els.push(row(...(S.gCells[sel] ? [createButton({ label: tl('gBack'), onClick: () => (delete S.gCells[sel], redo()) }).el] : []), ...all));
      return els;
    },
    roll() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      sel = null;
      S.gCells = {};
      S.gStyle = S.mode === 'stroke' ? fresh('type-stroke', LINE_STYLES) : S.gStyle;
      S.gFills = pick([GLYPH_ZERO.gFills, 'bands arc target petals curve sun gem pies', 'grain arc glow gem donut', 'flat bands curve petals spark', 'arcs fan rings star flat', FILL_IDS.join(' ')]);
      S.gClear = S.mode === 'block' && Math.random() < 0.22 ? pick([50, 70, 90]) : 0;
      S.gPill = pick([100, 100, 60, 20]);
      S.gFull = pick([0, 0, 40]);
      S.gMini = pick([0, 0, 30, 60]);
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
