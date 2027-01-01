// Montar painel: soma instrumentos e outros gráficos em cima da peça, e deixa
// escolher o que cada um mede, a cor, o tamanho e o lugar.
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createSection } from '../../ui/controls/section.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createButton } from '../../ui/controls/button.js';
import { createPad } from '../../ui/controls/pad.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { DIALS, DIAL_IDS, DECK, MOST_PARTS, PART_RULES, part } from './dials.js';
import { drawPart } from './hud.js';
import { contrastRatio } from '../../core/color.js';

// onde cada peça nova nasce: a primeira no meio, as outras em volta
const SEATS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

/** Desenhinho de cada instrumento, feito pelo próprio instrumento. */
function icon(k, color) {
  const c = Object.assign(document.createElement('canvas'), { width: 72, height: 72, className: 'is-color' });
  Object.assign(c.style, { width: '36px', height: '36px', display: 'block' });
  const g = c.getContext('2d');
  const vals = [0.7, 0.35, 0.9, 0.55, 0.2, 0.8, 0.45, 1, 0.6, 0.3, 0.75, 0.5];
  const L = {
    u: 0.95, t: null, o: { weight: 2.2 }, colors: [color], ground: '#0a0a0a', kit: { fit: (t) => t, text(x, y, t, m = {}) { g.fillStyle = color; g.font = `600 ${Math.max(9, m.s || 10)}px sans-serif`; g.textAlign = m.al === 'c' ? 'center' : m.al === 'r' ? 'right' : 'left'; g.textBaseline = 'middle'; g.fillText(String(t), x, y); } }, no() {},
    readings: { one: (r) => ({ n: '', col: '', s: k === 'number' ? '42' : '', f: vals[r % vals.length] }), many: () => vals.map((f, i) => ({ n: k === 'list' ? 'abc' : '', col: '', s: k === 'list' ? String(9 - (i % 9)) : '', f })) },
    push(m) {
      g.fillStyle = g.strokeStyle = typeof m.c === 'string' ? m.c : color;
      g.beginPath();
      if (m.k === 'line') (m.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), (g.lineWidth = m.w), g.stroke());
      else if (m.k === 'rect') g.fillRect(m.x, m.y, m.w, m.h);
      else if (m.k === 'dot') (g.arc(m.x, m.y, m.r, 0, 7), g.fill());
      else if (m.k === 'poly') (m.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), g.fill());
      else if (m.k === 'arc') (g.arc(m.x, m.y, m.r1, m.a0 - Math.PI / 2, m.a1 - Math.PI / 2), g.arc(m.x, m.y, m.r0, m.a1 - Math.PI / 2, m.a0 - Math.PI / 2, true), g.fill());
    },
  };
  const ar = DIALS[k][2];
  const [w, h] = ar > 1 ? [66, 66 / Math.min(ar, 3)] : [66 * Math.max(ar, 0.4), 66];
  drawPart(L, part(k, 0, 0, 1, 1), 36, 36, w, h);
  return c;
}

export function createBoard({ S, tl, pick, make, update, rebuild, history, colors, table, chartTiles, chartName, names, canvas, ground, boxes, scale, mark }) {
  let sel = -1;
  let from = 'dials';
  const isDeck = () => S.chart === 'flightdeck';
  const now = () => (S.board.length ? S.board : isDeck() ? DECK : []);
  /** Antes de mexer no painel de fábrica, ele vira da pessoa. */
  const own = () => { if (!S.board.length && isDeck()) S.board = structuredClone(DECK); return S.board; };
  const title = (it) => (it.k.startsWith('c:') ? chartName(it.k.slice(2)) : pick(DIALS[it.k]));
  const label = (it, i) => `${i + 1}. ${title(it)}`;
  const put = (more, i = sel) => { own()[i] = { ...own()[i], ...more }; update(); };
  const redo = (fn) => { history.record(); fn(); rebuild(); update(); };
  /** A cor que mais aparece no fundo vem primeiro. */
  const seen = () => { const bg = ground(); return colors().map((c, i) => [i, contrastRatio(c, bg)]).sort((a, b) => b[1] - a[1]).map(([i]) => i); };
  /** Espera a peça entrar na imagem pra marcar e, se veio arrastada, pôr onde soltaram. */
  function land(i, at, tries = 90) {
    const b = boxes()[i];
    if (!b) return void (tries > 0 && requestAnimationFrame(() => land(i, at, tries - 1)));
    const m = scale();
    if (at && m && now()[i]) put({ x: clampTo('x', now()[i].x + (at[0] - b[0] - b[2] / 2) / m.x), y: clampTo('y', now()[i].y + (at[1] - b[1] - b[3] / 2) / m.y) }, i);
    mark();
  }
  function add(k, at = null) {
    if (now().length >= MOST_PARTS) return;
    redo(() => {
      const list = own();
      const ar = DIALS[k]?.[2] || 1.4;
      const s = isDeck() ? 0.14 : 0.42;
      const [w, h] = ar > 1 ? [s * Math.min(ar, 2.4), (s * Math.min(ar, 2.4)) / ar] : [s * ar, s];
      // cada uma nasce num lugar, pra não cair em cima da anterior
      const n = list.length;
      const [sx, sy] = SEATS[n % SEATS.length];
      const tone = seen();
      list.push(part(k, sx * s * 1.12, sy * s * 1.08, w, h, tone[n % Math.max(1, tone.length)] ?? 0, n, isDeck() ? {} : { back: true, clean: true }));
      sel = list.length - 1;
    });
    land(sel, at);
  }
  /** Pegar da lista e soltar na imagem. O clique continua valendo. */
  function drags(sec) {
    sec.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button) return;
      const b = e.target.closest('.shape-toggle, .da-tile');
      const k = b && (b.dataset.chart ? 'c:' + b.dataset.chart : b.dataset.part);
      if (!k) return;
      let ghost = null;
      const go = (v) => {
        if (!ghost && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 6) return;
        if (!ghost) {
          const art = b.querySelector('canvas');
          ghost = Object.assign(document.createElement('canvas'), { width: art.width, height: art.height, className: 'da-carry' });
          ghost.getContext('2d').drawImage(art, 0, 0);
          document.body.append(ghost);
        }
        ghost.style.translate = `${v.clientX}px ${v.clientY}px`;
      };
      const end = (v) => {
        removeEventListener('pointermove', go);
        removeEventListener('pointerup', end);
        removeEventListener('pointercancel', end);
        if (!ghost) return;
        ghost.remove();
        addEventListener('click', (c) => (c.stopPropagation(), c.preventDefault()), { capture: true, once: true });
        setTimeout(() => {
          const r = canvas().getBoundingClientRect();
          const at = [(v.clientX - r.left) / r.width, (v.clientY - r.top) / r.height];
          if (v.type === 'pointerup' && at.every((q) => q >= 0 && q <= 1)) add(k, at);
        }, 0);
      };
      addEventListener('pointermove', go);
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
    sec.addEventListener('dragstart', (e) => e.preventDefault());
    return sec;
  }
  const one = (text, keys, value, art, name, go) => {
    const { el } = createShapeToggleGrid({ label: text, shapes: Object.fromEntries(keys.map((k) => [k, {}])), value, forms: false, art, names: name, onChange: (v) => { const k = v.find((q) => !value.includes(q)) ?? v[0]; if (k != null) go(k); } });
    el.querySelector('.is-how')?.remove();
    return el;
  };
  const slide = (key, name, by = 100, unit = '%') => createSlider({ label: name, min: Math.round(PART_RULES[key][0] * by), max: Math.round(PART_RULES[key][1] * by), step: 1, soft: true, value: Math.round(now()[sel][key] * by), def: key === 't' || key === 'l' ? by : undefined, formatValue: (v) => `${v}${unit}`, onChange: (v) => put({ [key]: v / by }) }).el;

  return {
    now, isDeck,
    get sel() { return sel < now().length ? sel : -1; },
    pick(i) { sel = i; },
    move: (i, x, y) => put({ x: clampTo('x', x), y: clampTo('y', y) }, i),
    size: (i, w, h) => put({ w: clampTo('w', w), h: clampTo('h', h) }, i),
    remove() { if (this.sel >= 0) redo(() => { own().splice(sel, 1); sel = -1; }); },
    section() {
      const list = now();
      if (sel >= list.length) sel = -1;
      const els = [Object.assign(make('p', 'control-hint'), { textContent: tl(matchMedia('(pointer: coarse)').matches ? 'bdHintTouch' : 'bdHint') })];
      els.push(createSegmented({ label: tl('bdAdd'), value: from, options: ['dials', 'charts'].map((v) => ({ value: v, label: tl('bd_' + v) })), onChange: (v) => ((from = v), rebuild()) }).el);
      if (from === 'dials') {
        const grid = one(tl('bdPick'), DIAL_IDS, [], (k) => icon(k, '#f1eec0'), (k) => pick(DIALS[k]), (k) => add(k));
        grid.querySelectorAll('.shape-toggle').forEach((b, i) => { b.dataset.part = DIAL_IDS[i]; });
        els.push(grid);
      }
      else els.push(...chartTiles((id) => add('c:' + id)));
      if (!list.length) return drags(createSection(tl('bdT'), els, { id: 'da-board' }));
      els.push(createSelect({ label: tl('bdNow'), value: String(sel), options: [{ value: '-1', label: tl('none') }, ...list.map((it, i) => ({ value: String(i), label: label(it, i) }))], onChange: (v) => ((sel = +v), rebuild(), update()) }).el);
      const it = list[sel];
      if (it) {
        const box = [];
        const { rows, cols } = names();
        const chart = it.k.startsWith('c:');
        if (!chart) {
          if (rows.length > 1 && !it.down) box.push(createSelect({ label: tl('bdRow'), value: String(it.r % rows.length), options: rows.slice(0, 400).map((t, i) => ({ value: String(i), label: t || '–' })), onChange: (v) => (history.record(), put({ r: +v })) }).el);
          if (cols.length > 1) box.push(createSelect({ label: tl('bdCol'), value: String(it.v % cols.length), options: cols.map((t, i) => ({ value: String(i), label: t || '–' })), onChange: (v) => (history.record(), put({ v: +v })) }).el);
          if (cols.length > 1 && DIALS[it.k][3] > 1) box.push(createToggleSwitch({ label: tl('bdDown'), value: it.down, onChange: (v) => redo(() => put({ down: v })) }).el);
          const pal = colors();
          box.push(one(tl('color'), pal.map((_, i) => String(i)), [String(it.c % pal.length)], (i) => { const c = Object.assign(document.createElement('canvas'), { width: 60, height: 60, className: 'is-color' }); Object.assign(c.style, { width: '30px', height: '30px', display: 'block' }); const g = c.getContext('2d'); (g.fillStyle = pal[i]), g.fillRect(0, 0, 60, 60); return c; }, (i) => `${tl('color')} ${+i + 1}`, (i) => redo(() => put({ c: +i }))));
          box.push(createToggleSwitch({ label: tl('bdFull'), value: it.full, onChange: (v) => (history.record(), put({ full: v })) }).el);
        }
        for (const [k, name] of [['back', 'bdBase'], ['clean', 'bdClean']]) box.push(createToggleSwitch({ label: tl(name), value: k === 'clean' ? !it.clean : it.back, onChange: (v) => (history.record(), put({ [k]: k === 'clean' ? !v : v })) }).el);
        const axis = (k) => ({ min: PART_RULES[k][0] * 100, max: PART_RULES[k][1] * 100, step: 1, value: Math.round(it[k] * 100), def: 0, unit: '%' });
        box.push(createPad({ label: tl('bdPlace'), x: axis('x'), y: axis('y'), down: true, onChange: (x, y) => put({ x: x / 100, y: y / 100 }) }).el);
        const was = { w: it.w, h: it.h };
        box.push(
          createSlider({ label: tl('bdSize'), min: 10, max: 500, step: 1, soft: true, value: 100, def: 100, formatValue: (v) => `${v}%`, onChange: (v) => put({ w: clampTo('w', (was.w * v) / 100), h: clampTo('h', (was.h * v) / 100) }) }).el,
          slide('w', tl('bdW')), slide('h', tl('bdH')),
          createToggleSwitch({ label: tl('bdText'), value: it.text, onChange: (v) => redo(() => put({ text: v })) }).el,
        );
        if (!chart) box.push(...(it.text ? [slide('t', tl('bdLetter'))] : []), slide('l', tl('bdLine')));
        const row = make('div', 'ob-dock-row');
        row.append(
          createButton({ label: tl('bdCopy'), onClick: () => redo(() => { own().push({ ...own()[sel], x: clampTo('x', it.x + it.w * 0.3), y: clampTo('y', it.y + it.h * 0.3) }); sel = own().length - 1; }) }).el,
          createButton({ label: tl('bdTop'), onClick: () => redo(() => { own().push(...own().splice(sel, 1)); sel = own().length - 1; }) }).el,
          createButton({ label: tl('bdDrop'), onClick: () => redo(() => { own().splice(sel, 1); sel = -1; }) }).el,
        );
        els.push(...box, row);
      }
      if (S.board.length) els.push(createButton({ label: tl(isDeck() ? 'bdBack' : 'bdClear'), onClick: () => redo(() => { S.board = []; sel = -1; }) }).el);
      return drags(createSection(tl('bdT'), els, { id: 'da-board' }));
    },
  };
}
const clampTo = (k, v) => Math.min(PART_RULES[k][1], Math.max(PART_RULES[k][0], v));
