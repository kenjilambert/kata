// Aba Dataviz: uma tabela vira desenho. Cola, abre ou usa um exemplo; escolhe a
// peça; e cada canal (cor, símbolo, tamanho, giro, opacidade, altura) reage ao
// valor do jeito que a pessoa mandar.
import { rollFinish, FINISH_ZERO } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createFormEditor } from '../../ui/shapeForms.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createPatternColors, createPatternTheme, orderSections } from '../../ui/patternEditors.js';
import { createExportSection } from '../../ui/exportSection.js';
import { createOuts } from './outs.js';
import { createHistory } from '../../ui/history.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { createGifButton } from '../../ui/gifButton.js';
import { showToast } from '../../ui/toast.js';
import { sheetReserve } from '../../ui/phoneSheet.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { PRESETS } from '../../core/palette.js';
import { savePhoto, shrinkPhoto, loadPhoto } from '../../core/photos.js';
import { VISUALS, wear } from './visuals.js';
import { saveImage, isClear, wantsClear } from '../../core/saveImage.js';
import { getPngSize, videoSize, sizeFor } from '../../core/exportSize.js';
import { OWN_FONT, addFont, loadFonts, ownFonts, hasFont, fontCss } from '../../core/fonts.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { buildCustomShapeDefs } from '../grid-icons/generator.js';
import { createDataEngine, canRace, FONT } from './engine.js';
import { CHARTS, FAMILIES } from './layouts.js';
import { idleOf } from './matters.js';
import { SAMPLES, sampleTable } from './samples.js';
import { openTable, writeTable, readText, readFile, MAX_ROWS } from './parse.js';
import { rolesOf } from './frame.js';
import { prepare, OPS, PERIODS, JOINS, COUNTS, GAPS, MAX_FILTERS } from './prep.js';
import { draw, inks } from './draw.js';
import { openSheet } from './sheet.js';
import { tl, chartName, valueName } from './words.js';
import * as D from './state.js';

const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'shapeForms', 'customShapes', 'customShapeCounter'];
// abre numa capa: 8.760 pontos, um pra cada hora do ano
let S = Object.assign(wear(D.fresh(), 'sun'), { sample: 'sun' });
let looksOpen = true;
let open = { family: 'kata', channel: '', filters: false }; // o que está aberto no painel: não é da peça
let mounted = null;

const make = (tag, cls = '', ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (tag === 'button') el.type = 'button';
  el.append(...kids);
  return el;
};
const hint = (text) => make('p', 'control-hint', text);
const colorsNow = () => [patternState.background || '#0a0a0a', patternState.colors.map((c) => c.color)];
const themeColors = (k) => ((t) => [t.background, t.colors.map((c) => c.color)])(PRESETS[k]);
const familyOf = (chart) => FAMILIES.find(([, list]) => list.includes(chart))?.[0] || 'kata';

function frameOptions() {
  return [
    { value: 'full', ratio: Math.max(0.4, Math.min(2.5, innerWidth / Math.max(1, innerHeight))), label: t('gradientFrameFull'), caption: t('frameFullShort') },
    { value: 'square', ratio: EXPORT_FRAME_RATIOS.square, label: t('exportFrame_square'), caption: '1:1' },
    { value: 'portrait', ratio: EXPORT_FRAME_RATIOS.portrait, label: t('exportFrame_portrait'), caption: '4:5' },
    { value: 'story', ratio: EXPORT_FRAME_RATIOS.story, label: t('exportFrame_story'), caption: '9:16' },
    { value: 'landscape', ratio: EXPORT_FRAME_RATIOS.landscape, label: t('exportFrame_landscape'), caption: '16:9' },
  ].filter((o) => o.value === 'full' || EXPORT_FRAME_RATIOS[o.value]);
}

// ---- da tabela crua até a que o desenho lê ---------------------------------
const kept = new Map();
function once(key, build) {
  if (!kept.has(key)) {
    if (kept.size > 12) kept.delete(kept.keys().next().value);
    kept.set(key, build());
  }
  return kept.get(key);
}
const rawTable = () => (S.data ? once(S.data, () => openTable(S.data)) : once(`${S.sample}|${getLang()}`, () => sampleTable(S.sample, getLang())));
const isOwnMap = () => S.map.name !== -1 || S.map.group !== -1 || S.map.vals.length > 0;
function mapNow(chart = S.chart) {
  const c = CHARTS[chart];
  return !S.data && !isOwnMap() && c?.map && c.sample === S.sample ? { name: -1, group: -1, vals: [], ...c.map } : S.map;
}
function tableNow() {
  const table = rawTable();
  const p = S.prep;
  const plain = !p.filters.length && p.period === 'none' && p.count === 'raw' && p.gaps === 'gap' && !p.flip && !['min', 'median'].includes(p.join);
  if (plain) return table;
  const map = mapNow();
  return once(JSON.stringify([S.data ? S.data.length + S.data.slice(0, 200) : S.sample, getLang(), p, map]), () => prepare(table, p, rolesOf(table, map), getLang()));
}
const mapAfter = () => (S.prep.flip ? { name: -1, group: -1, vals: [] } : mapNow());
function headNow(k) {
  if (S[k] != null) return S[k];
  if (S.data) return '';
  const c = CHARTS[S.chart];
  if (k === 'sub' && c?.sub && c.sample === S.sample) return c.sub[getLang() === 'en' ? 1 : 0];
  return rawTable()[k] || '';
}
const fontNow = (f) => (f && hasFont(f) ? fontCss(f, FONT) : '');

export const dataModule = {
  id: 'data',
  label: () => t('tabData'),

  async mount(container) {
    const themes = await loadThemes().catch(() => null);
    if (themes && !isPatternStateInitialized()) {
      markPatternStateInitialized();
      const keys = Object.keys(themes);
      applyTheme(keys.find((k) => k !== 'blank') ?? keys[0], themes);
      patternState.resolution = 3;
    }
    loadFonts().then(() => (S.font || S.titleFont) && mounted === me && update());

    const root = make('div', 'mo-layout da-layout');
    const sidebar = make('div', 'mo-controls vt-controls');
    const stage = make('div', 'mo-stage');
    const resultTitle = make('div', 'mo-result-title', t('tabData'));
    const wrap = make('div', 'vt-preview-wrap da-wrap');
    const canvas = make('canvas', 'vt-canvas');
    canvas.setAttribute('role', 'img');
    const veil = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    veil.setAttribute('class', 'da-marks');
    veil.setAttribute('aria-hidden', 'true');
    const tip = make('div', 'da-tip');
    tip.hidden = true;
    const need = make('div', 'da-need');
    need.hidden = true;
    const bar = make('div', 'da-bar');
    bar.hidden = true;
    wrap.append(canvas, veil, tip, need, bar);
    stage.append(resultTitle, wrap);

    const eng = createDataEngine(canvas);
    const me = { eng };
    mounted = me;
    let exportSection = null;
    let cleanTheme = null;
    let fullRatio = 1;
    let chosen = null; // texto selecionado na arte

    function fullBox() {
      wrap.style.width = wrap.style.height = '';
      if (document.fullscreenElement === wrap) return { w: innerWidth, h: innerHeight };
      void stage.offsetWidth;
      const cs = getComputedStyle(stage);
      const px = (k) => parseFloat(cs[k]) || 0;
      const w = Math.max(160, (stage.clientWidth || innerWidth) - px('paddingLeft') - px('paddingRight'));
      const top = wrap.getBoundingClientRect().top;
      const free = matchMedia('(min-width: 769px)').matches ? stage.getBoundingClientRect().top + stage.clientTop + stage.clientHeight - px('paddingBottom') - top : Infinity;
      const h = Math.max(160, Math.min(free, innerHeight - top - sheetReserve() - px('paddingBottom') - 12));
      return { w: Math.round(w), h: Math.round(h) };
    }
    const isFull = () => S.format === 'full' || !EXPORT_FRAME_RATIOS[S.format];
    const ratioNow = () => (isFull() ? fullRatio : EXPORT_FRAME_RATIOS[S.format]);

    let box = { w: 300, h: 300 };
    function layoutBox() {
      if (isFull()) {
        box = fullBox();
        fullRatio = box.w / box.h;
        Object.assign(wrap.style, { aspectRatio: '', maxWidth: '', width: `${box.w}px`, height: `${box.h}px` });
      } else {
        const r = ratioNow();
        Object.assign(wrap.style, { width: '', height: '', aspectRatio: String(r), maxWidth: `${Math.round(innerHeight * 0.78 * r)}px` });
        const b = wrap.getBoundingClientRect();
        box = { w: Math.max(80, b.width), h: Math.max(80, b.width / r) };
      }
      canvas.style.objectFit = document.fullscreenElement === wrap && !isFull() ? 'contain' : '';
    }
    function optionsNow() {
      const [background, colors] = colorsNow();
      const table = tableNow();
      const { on, ...space } = S.space;
      return {
        ...S, table, map: mapAfter(), background, colors, lang: getLang(),
        opts: { ...S.opts, agg: ['min', 'median'].includes(S.prep.join) ? 'sum' : S.prep.join },
        photo: photo.pic, photoUrl: photo.url, title: headNow('title'), sub: headNow('sub'), source: headNow('source'), suffix: S.suffix || table.unit || '',
        font: fontNow(S.font), titleFont: fontNow(S.titleFont || S.font), shapes: patternState.shapesAllowed,
        space: { on, ...space }, ratio: ratioNow(), box, density: Math.min(2, devicePixelRatio || 1),
      };
    }
    function paint() {
      const o = optionsNow();
      if (!o.table.rows.length) return showNeed('rows');
      eng.setOptions(o);
      canvas.setAttribute('aria-label', [chartName(S.chart), o.title, o.sub].filter(Boolean).join('. '));
      requestAnimationFrame(() => mounted === me && mark());
    }
    function update() {
      paint();
      history.recordSoon();
      exportSection?.refresh();
    }
    function relayout() {
      layoutBox();
      paint();
      exportSection?.refresh();
    }

    // ---- falta alguma coisa na tabela pra este gráfico
    let missing = null;
    function showNeed(why) {
      if (why === missing) return;
      missing = why;
      need.hidden = !why;
      canvas.style.visibility = why ? 'hidden' : '';
      if (!why) return;
      pickText(null);
      const p = make('p', '', tl('no_' + why));
      need.replaceChildren(p);
      if (why !== 'rows') {
        const b = make('button', 'control-button control-button-primary', tl('tryIt'));
        b.addEventListener('click', () => {
          history.record();
          Object.assign(S, { data: '', sample: CHARTS[S.chart].sample, auto: true, title: null, sub: null, source: null, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep, edits: {} });
          (buildSidebar(), update());
        });
        need.append(b);
      }
    }
    eng.onMiss(showNeed);
    eng.onGeo(() => {
      idleMemo.clear();
      queue.push(...waiting.splice(0));
      startThumbs();
      buildSidebar();
    });

    // ---- foto ou vídeo dentro das formas
    const photo = { pic: null, url: '', id: '' };
    const dropPhoto = () => {
      if (photo.pic?.pause) (photo.pic.pause(), URL.revokeObjectURL(photo.pic.src));
      photo.pic?.close?.();
      Object.assign(photo, { pic: null, url: '', id: '' });
      S.photo = '';
    };
    const asUrl = (blob) => new Promise((ok) => Object.assign(new FileReader(), { onload: (e) => ok(e.target.result) }).readAsDataURL(blob));
    async function readPhoto() {
      if (!S.photo || photo.id === S.photo) return;
      const want = S.photo;
      const blob = await loadPhoto(want.slice(6)).catch(() => null);
      if (!blob || mounted !== me || S.photo !== want) return;
      const [pic, url] = [await createImageBitmap(blob), await asUrl(blob)];
      photo.pic?.close?.();
      Object.assign(photo, { pic, url, id: want });
      (buildSidebar(), paint());
    }
    async function usePhoto(file) {
      try {
        history.record();
        if (file.type.startsWith('video/')) {
          const v = Object.assign(make('video'), { muted: true, loop: true, playsInline: true, src: URL.createObjectURL(file) });
          await new Promise((ok, no) => ((v.onloadeddata = ok), (v.onerror = no)));
          await v.play().catch(() => {});
          dropPhoto();
          Object.assign(photo, { pic: v, id: 'video' });
          S.live = true;
        } else {
          const id = await savePhoto(await shrinkPhoto(file));
          dropPhoto();
          S.photo = 'photo:' + id;
          await readPhoto();
          if (!photo.pic) throw new Error('foto vazia');
        }
        if (mounted !== me) return;
        (buildSidebar(), update());
      } catch (err) {
        console.warn('Dataviz: foto', err);
        showToast(tl('photoBad'), { kind: 'error' });
      }
    }

    // ---- histórico, presets, link
    const cleanFont = { test: (v) => !v || OWN_FONT.test(v) };
    const capture = () => ({ d: structuredClone(S), p: pickPattern(PATTERN_KEYS) });
    const restore = (snap) => {
      mine.clear();
      pickText(null);
      S = D.tidy(snap?.d, cleanFont);
      restorePattern(snap?.p);
      open.family = familyOf(S.chart);
      buildSidebar();
      relayout();
      eng.replay();
      history.recordSoon();
      readPhoto();
    };
    const mine = createMyPresets({ id: 'data', capture, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    const history = createHistory({
      id: 'data', capture, restore,
      canvas: () => canvas,
      exportBlob: (long) => eng.exportPNG(long),
      actions: { lucky: () => lucky(), png: () => savePng(), pause: () => eng.setPaused(!eng.isPaused()) },
      stage: () => wrap,
      forLink: (snap) => {
        const known = snap.p.shapesAllowed.filter((k) => Object.hasOwn(SHAPES, k));
        const { themeKey, background, colors } = snap.p;
        // fonte do computador da pessoa não viaja num link
        return { d: D.pack({ ...snap.d, font: '', titleFont: '' }), p: { themeKey, background, colors, shapesAllowed: known.length ? known : ['disc'] } };
      },
      linkShape: (snap) => ({ ...snap, d: D.shape() }),
      cleanLink: ({ d, p = {} }) => {
        if (!d) return null;
        const hex = (c) => /^#[0-9a-f]{6}$/i.test(c);
        const colors = (Array.isArray(p.colors) ? p.colors : []).filter((c) => c && hex(c.color)).slice(0, 16).map((c) => ({ color: c.color, weight: Number.isFinite(c.weight) ? Math.min(10, Math.max(0, c.weight)) : 1 }));
        const shapes = [...new Set(p.shapesAllowed || [])].filter((k) => Object.hasOwn(SHAPES, k));
        return {
          d: D.tidy(D.unpack(d)),
          p: { themeKey: themes && Object.hasOwn(themes, p.themeKey ?? '') ? p.themeKey : 'custom', ...(hex(p.background) && { background: p.background }), ...(colors.length && { colors }), ...(shapes.length && { shapesAllowed: shapes }) },
        };
      },
    });
    const offKeys = history.listenKeys();

    // ---- a tabela da pessoa
    // desenhos de campo: precisam de linhas e colunas pra dizer alguma coisa
    const FIELD = ['poster', 'stitch', 'terrain', 'globe', 'lens', 'currents', 'kinship', 'letters', 'mesh', 'relief', 'fan', 'heat'];
    /** name: nome do arquivo ('' quando foi colado). null = a mesma tabela, só editada. */
    function useTable(table, name = '') {
      history.record();
      if (name !== null) Object.assign(S, { title: name, sub: '', source: '' });
      S.data = writeTable(table);
      S.map = { name: -1, group: -1, vals: [] };
      S.prep = D.fresh().prep;
      S.edits = {};
      S.auto = false;
      const nums = table.cols.filter((c) => c.type === 'num').length;
      if (name !== null && FIELD.includes(S.chart) && nums < 2 && table.rows.length < 60) S.chart = table.cols[0].type === 'date' ? 'spiral' : 'quilt';
      // o gráfico de agora não serve pra esta tabela: vai pro primeiro que serve
      if (tryChart(S.chart)) S.chart = ['stitch', 'dotrows', 'quilt', 'ribbons', 'bars', 'swarm', 'number'].find((c) => !tryChart(c)) || S.chart;
      open.family = familyOf(S.chart);
      pickText(null);
      buildSidebar();
      update();
      eng.replay();
      showToast(table.cut ? tl('cut', { n: MAX_ROWS.toLocaleString(getLang()) }) : tl('opened'), { kind: table.cut ? 'info' : 'success' });
    }
    const small = document.createElement('canvas');
    small.width = small.height = 40;
    /** '' quando o gráfico dá certo com os dados de agora; senão, o que falta. */
    function tryChart(chart) {
      paintOptionsOnly();
      return eng.thumb(small, { chart, opts: {}, map: S.map }) || '';
    }
    const paintOptionsOnly = () => eng.setOptions(optionsNow());
    async function useFile(file) {
      try {
        const list = await readFile(file, getLang());
        if (!list.length) throw new Error('sem tabela');
        const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60);
        if (list.length === 1) return useTable(list[0].table, name);
        const which = await pickSheet(list.map((s) => s.name));
        if (which >= 0) useTable(list[which].table, list[which].name || name);
      } catch (err) {
        console.warn('Dataviz:', err);
        showToast(tl('badFile'), { kind: 'error' });
      }
    }
    function pickSheet(names) {
      return new Promise((done) => {
        const d = make('dialog', 'keys-dialog da-pick', make('h2', '', tl('sheets')));
        let got = -1;
        names.forEach((n, i) => {
          const b = make('button', 'control-button', n || `${i + 1}`);
          b.addEventListener('click', () => ((got = i), d.close()));
          d.append(b);
        });
        d.addEventListener('close', () => (d.remove(), done(got)));
        d.addEventListener('click', (e) => e.target === d && d.close());
        document.body.append(d);
        d.showModal();
      });
    }
    const picker = make('input');
    picker.type = 'file';
    picker.accept = '.csv,.tsv,.txt,.json,.xlsx,text/csv,text/plain,application/json';
    picker.hidden = true;
    picker.addEventListener('change', () => picker.files[0] && useFile(picker.files[0]).finally(() => (picker.value = '')));

    // ---- histórico de um ajuste e ajudantes de controle
    const opt = (k) => D.optOf(S, k);
    const set = (k, v) => ((S.opts[k] = v), update());
    const pc = (v) => `${v}%`;
    /** Slider de uma opção guardada de 0 a 1 (ou mais) e mostrada de 0 a 100. */
    const slide = (k, label, { get = () => opt(k), put = (v) => set(k, v), by = 100, rule = D.OPTS[k], show = pc, soft, def, step = 1 } = {}) =>
      createSlider({ label, min: Math.round(rule[0] * by), max: Math.round(rule[1] * by), step, value: Math.round(get() * by), formatValue: show, ...(soft && { soft: true, def: def ?? Math.round((D.optOf({ opts: {}, chart: S.chart }, k) ?? 1) * by) }), onChange: (v) => put(v / by) }).el;
    const whole = (k, label, show = String, more = {}) => slide(k, label, { by: 1, show, ...more });
    const space = (k, label, more = {}) => slide(k, label, { get: () => S.space[k], put: (v) => ((S.space[k] = v), update()), rule: D.SPACE_OPTS[k], def: Math.round(D.SPACE[k] * (more.by ?? 100)), ...more });
    const flip = (k, label, rebuild) => createToggleSwitch({ label, value: opt(k), onChange: (v) => (set(k, v), rebuild && buildSidebar()) }).el;
    const choose = (k, label, list, rebuild) => createSelect({ label, value: opt(k), options: list, onChange: (v) => (history.record(), set(k, v), rebuild && buildSidebar()) }).el;
    const tabs = (label, value, list, go) => createSegmented({ label, value, options: list, onChange: go }).el;
    const byList = () => ['value', 'row', 'col', 'centre', 'noise'].map((v) => ({ value: v, label: tl('by' + v[0].toUpperCase() + v.slice(1)) }));
    /** Um pedaço do painel que abre e fecha, dentro de uma seção. */
    function fold(key, title, build, summary = '') {
      const box = make('div', 'da-fold');
      const head = make('button', 'da-fold-head', make('span', '', title), make('span', 'da-fold-now', summary));
      const isOpen = open.channel === key;
      head.setAttribute('aria-expanded', String(isOpen));
      box.classList.toggle('is-open', isOpen);
      head.addEventListener('click', () => {
        open.channel = open.channel === key ? '' : key;
        buildSidebar();
        sidebar.querySelector(`[data-fold="${key}"] .da-fold-head`)?.focus({ preventScroll: true });
      });
      box.dataset.fold = key;
      box.append(head);
      if (isOpen) box.append(make('div', 'da-fold-body', ...build()));
      return box;
    }

    // ---- seções
    function sourceSection() {
      const raw = rawTable();
      const now = tableNow();
      const cols = raw.cols.map((c, i) => ({ value: i, label: c.name || `${tl('column')} ${i + 1}` }));
      const roles = rolesOf(raw, mapNow());
      const sampleSel = createSelect({
        label: tl('sample'),
        value: S.data ? 'own' : S.sample,
        options: [...(S.data ? [{ value: 'own', label: tl('own') }] : []), ...Object.entries(SAMPLES).map(([k, s]) => ({ value: k, label: s.name[getLang() === 'en' ? 1 : 0] }))],
        onChange: (v) => {
          if (v === 'own') return;
          history.record();
          Object.assign(S, { data: '', sample: v, auto: false, title: null, sub: null, source: null, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep, edits: {} });
          if (tryChart(S.chart)) S.chart = Object.keys(CHARTS).find((c) => CHARTS[c].sample === v && !tryChart(c)) || S.chart;
          open.family = familyOf(S.chart);
          pickText(null);
          (buildSidebar(), update(), eng.replay());
        },
      }).el;
      const row = make('div', 'da-two', createButton({ label: tl('edit'), onClick: () => openSheet(rawTable(), (table) => useTable(table, S.data ? null : '')) }).el, createButton({ label: tl('upload'), onClick: () => picker.click() }).el);
      const lang = getLang();
      const size = S.prep.filters.length ? tl('kept', { n: now.rows.length.toLocaleString(lang), all: raw.rows.length.toLocaleString(lang) }) : tl('size', { r: raw.rows.length.toLocaleString(lang), c: raw.cols.length });
      const remap = (k, v) => (history.record(), (S.map = { ...mapNow(), [k]: v }), buildSidebar(), update());
      const els = [sampleSel, row, make('p', 'da-size', size), hint(tl('files'))];
      if (raw.cols.length > 1) els.push(createSelect({ label: tl('name'), value: mapNow().name >= 0 ? mapNow().name : -1, options: [{ value: -1, label: `${tl('auto')}: ${raw.cols[roles.name]?.name || tl('none')}` }, ...cols], onChange: (v) => remap('name', +v) }).el);
      if (raw.cols.length > 2) els.push(createSelect({ label: tl('group'), value: mapNow().group, options: [{ value: -1, label: `${tl('auto')}: ${raw.cols[roles.group]?.name || tl('none')}` }, { value: -2, label: tl('none') }, ...cols], onChange: (v) => remap('group', +v) }).el);
      if (roles.nums.length > 1) {
        const chips = make('div', 'da-chips');
        chips.setAttribute('role', 'group');
        chips.setAttribute('aria-label', tl('values'));
        const on = new Set(roles.vals);
        for (const c of roles.nums) {
          const b = make('button', 'da-chip' + (on.has(c) ? ' is-on' : ''), raw.cols[c].name);
          b.setAttribute('aria-pressed', String(on.has(c)));
          b.addEventListener('click', () => {
            if (on.has(c) && on.size > 1) on.delete(c);
            else on.add(c);
            remap('vals', [...on].sort((a, b2) => a - b2));
          });
          chips.append(b);
        }
        els.push(make('div', 'control', make('span', 'control-label', tl('values')), chips));
      }
      return createSection(tl('source'), els, { id: 'source' });
    }

    function prepSection() {
      const raw = rawTable();
      const p = S.prep;
      const put = (k, v) => (history.record(), (p[k] = v), buildSidebar(), update(), eng.replay());
      const els = [];
      p.filters.forEach((f, i) => {
        const kind = raw.cols[f.c]?.type || 'text';
        const val = make('input', 'preset-name-input da-filter-in');
        val.value = f.v;
        val.type = kind === 'date' ? 'date' : 'text';
        if (kind === 'num') val.inputMode = 'decimal';
        val.maxLength = 80;
        val.setAttribute('aria-label', tl('value'));
        val.addEventListener('input', () => ((f.v = val.value), update(), sizeNow()));
        const x = make('button', 'da-x', '×');
        x.title = tl('dropFilter');
        x.setAttribute('aria-label', tl('dropFilter'));
        x.addEventListener('click', () => put('filters', p.filters.filter((_, j) => j !== i)));
        els.push(make('div', 'da-filter',
          make('div', 'da-filter-top', make('span', 'control-label', `${tl('filter')} ${i + 1}`), x),
          createSelect({ label: tl('column'), value: f.c, options: raw.cols.map((c, j) => ({ value: j, label: c.name || `${tl('column')} ${j + 1}` })), onChange: (v) => { const k = raw.cols[+v].type; Object.assign(f, { c: +v, op: OPS[k][0], v: '' }); put('filters', p.filters); } }).el,
          createSelect({ label: tl('rule'), value: f.op, options: OPS[kind].map((k) => ({ value: k, label: tl('op_' + k) })), onChange: (v) => { f.op = v; put('filters', p.filters); } }).el,
          make('label', 'control', make('span', 'control-label', tl('value')), val)));
      });
      if (p.filters.length < MAX_FILTERS) els.push(createButton({ label: tl('addFilter'), onClick: () => { const c = Math.max(0, raw.cols.findIndex((k) => k.type === 'num')); put('filters', [...p.filters, { c, op: OPS[raw.cols[c].type][0], v: '' }]); } }).el);
      const pick = (k, label, list, pre) => createSelect({ label, value: p[k], options: list.map((v) => ({ value: v, label: tl(pre + v) })), onChange: (v) => put(k, v) }).el;
      if (raw.cols.some((c) => c.type === 'date')) els.push(pick('period', tl('period'), PERIODS, 'p_'));
      els.push(pick('join', tl('join'), JOINS, 'j_'), pick('count', tl('count'), COUNTS, 'c_'), pick('gaps', tl('gaps'), GAPS, 'g_'));
      els.push(createToggleSwitch({ label: tl('flipTable'), value: p.flip, onChange: (v) => put('flip', v) }).el);
      return createSection(tl('prep'), els, { id: 'da-prep' });
    }
    const sizeNow = () => {
      const el = sidebar.querySelector('.da-size');
      if (el) el.textContent = tl('kept', { n: tableNow().rows.length.toLocaleString(getLang()), all: rawTable().rows.length.toLocaleString(getLang()) });
    };

    // miniaturas: uma por vez, quando o navegador está folgado
    const thumbs = new Map();
    let queue = [];
    let waiting = [];
    let idle = 0;
    const later = globalThis.requestIdleCallback || ((fn) => setTimeout(fn, 30));
    const drop = globalThis.cancelIdleCallback || clearTimeout;
    function thumbKey(c) {
      return JSON.stringify([c, S.data ? [S.data.length, S.data.slice(0, 300), S.map, S.prep] : 0, colorsNow(), getLang(), patternState.shapesAllowed]);
    }
    function nextThumb() {
      idle = 0;
      const job = queue.shift();
      if (!job || mounted !== me) return;
      if (job.c.isConnected) {
        const def = CHARTS[job.chart];
        const own = !!S.data;
        const why = eng.thumb(job.c, job.more || { chart: job.chart, opts: {}, fill: 'auto', cell: 34, space: null, ...FINISH_ZERO, ...(own ? {} : { table: once(`${def.sample}|${getLang()}`, () => sampleTable(def.sample, getLang())), map: { name: -1, group: -1, vals: [], ...def.map } }) });
        job.b.classList.toggle('is-off', !!why);
        job.b.title = why ? tl('no_' + why) : '';
        // o mapa ainda está chegando: tenta de novo quando ele chegar
        if (why === 'geo') (job.b.classList.remove('is-off'), (job.b.title = ''), waiting.push(job));
        else thumbs.set(job.key, { why, c: job.c });
        if (thumbs.size > 130) thumbs.delete(thumbs.keys().next().value);
      }
      if (queue.length) idle = later(nextThumb);
    }
    function chartSection() {
      queue = [];
      const els = FAMILIES.map(([fam, list]) => {
        const box = make('div', 'da-family' + (open.family === fam ? ' is-open' : ''));
        const head = make('button', 'da-fold-head', make('span', '', tl('f_' + fam)), make('span', 'da-fold-now', list.includes(S.chart) ? chartName(S.chart) : ''));
        head.setAttribute('aria-expanded', String(open.family === fam));
        head.addEventListener('click', () => ((open.family = open.family === fam ? '' : fam), buildSidebar()));
        box.append(head);
        if (open.family !== fam) return box;
        const grid = make('div', 'da-tiles');
        for (const id of list) {
          const b = make('button', 'da-tile' + (S.chart === id ? ' is-on' : ''));
          b.setAttribute('aria-pressed', String(S.chart === id));
          const key = thumbKey(id);
          const had = thumbs.get(key);
          const c = had?.c || make('canvas');
          if (had) (b.classList.toggle('is-off', !!had.why), (b.title = had.why ? tl('no_' + had.why) : ''));
          else {
            c.width = 240;
            c.height = 148;
            queue.push({ c, b, chart: id, key });
          }
          b.append(c, make('span', '', chartName(id)));
          b.addEventListener('click', () => pickChart(id));
          grid.append(b);
        }
        box.append(grid);
        return box;
      });
      return createSection(tl('chart'), els, { id: 'da-chart' });
    }
    const startThumbs = () => (drop(idle), (idle = queue.length ? later(nextThumb) : 0));
    function pickChart(id) {
      if (id === S.chart) return eng.replay();
      history.record();
      S.chart = id;
      S.edits = Object.fromEntries(Object.entries(S.edits).filter(([k]) => ['title', 'sub', 'source'].includes(k)));
      if (!S.data && (S.auto || tryChart(id))) {
        S.sample = CHARTS[id].sample;
        S.map = { name: -1, group: -1, vals: [] };
        if (S.title == null) S.prep = D.fresh().prep;
      }
      pickText(null);
      buildSidebar();
      update();
      eng.replay();
    }

    const isArt = () => !!CHARTS[S.chart]?.art;
    const uses = (k) => CHARTS[S.chart]?.use.includes(k);
    const usesGlyphs = () => uses('glyphs') || S.chart === 'quilt';
    /** Os ajustes que não mudam nada neste gráfico, com estes dados. Ficam fora do painel. */
    const LOOK = ['tones', 'contrast', 'colorCurve', 'from', 'to', 'flip', 'even', 'colorBy2', 'colorBy', 'cell', 'glyphs', 'climb', 'symbolBy', 'symbolCurve', 'steps', 'order', 'warp', 'sizeLo', 'sizeHi', 'turnLo', 'turnHi', 'seeLo', 'seeHi', 'sort', 'top'];
    const idleMemo = new Map();
    function idleNow() {
      // o pôster junta várias peças e usa quase tudo: conferir de novo só atrasaria
      if (CHARTS[S.chart].idle) return new Set(CHARTS[S.chart].idle);
      const own = CHARTS[S.chart].lit ? [] : CHARTS[S.chart].use.filter((k) => D.OPTS[k] && !['goal', 'ground', 'round', 'photo'].includes(k));
      // só o que pode ligar ou desligar outro ajuste entra na chave
      const key = JSON.stringify([thumbKey(S.chart), ...['tones', 'colorBy', 'glyphs', 'climb', 'plan', 'sort', 'log', 'smooth'].map(opt), opt('own')?.length, opt('levels') > 0]);
      if (!idleMemo.has(key)) {
        if (idleMemo.size > 60) idleMemo.clear();
        const q = optionsNow();
        const ink = inks(q.background, q.colors);
        idleMemo.set(key, q.table ? idleOf({ ...q, n: ink.list.length, ramp: ink.ramp, colors: ink.list }, [...new Set([...LOOK, ...own])]) : new Set());
      }
      return idleMemo.get(key);
    }
    const alive = (k) => !idleNow().has(k);
    function lookSection() {
      const els = [];
      const add = (k, make1) => alive(k) && els.push(make1());
      add('colorBy', () => choose('colorBy', tl('colorBy'), D.OPTS.colorBy.map((v) => ({ value: v, label: tl('k_' + v) })), true));
      add('tones', () => tabs(tl('tones'), opt('tones'), ['steps', 'blend', 'wash'].map((v) => ({ value: v, label: tl(v) })), (v) => (history.record(), set('tones', v), buildSidebar())));
      add('contrast', () => slide('contrast', tl('contrast'), { soft: true }));
      add('colorCurve', () => slide('colorCurve', tl('colorCurve'), { soft: true }));
      add('from', () => slide('from', tl('from')));
      add('to', () => slide('to', tl('to')));
      add('flip', () => flip('flip', tl('flip')));
      if (isArt()) add('even', () => flip('even', tl('even')));
      if (usesGlyphs()) add('colorBy2', () => choose('colorBy2', tl('colorBy2'), byList()));
      const textured = !isArt() || !!CHARTS[S.chart].fills;
      const own = (k, v) => ((S[k] = v), update());
      if (!isArt() || CHARTS[S.chart].fills) els.push(createSelect({ label: tl('fill'), value: S.fill, options: D.FILLS.map((v) => ({ value: v, label: tl(v) })), onChange: (v) => (history.record(), own('fill', v), buildSidebar()) }).el);
      if (textured ? S.fill !== 'flat' || alive('cell') : alive('cell')) els.push(createSlider({ label: tl('cell'), min: 4, max: 90, step: 1, value: S.cell, onChange: (v) => own('cell', v) }).el);
      if (['heat', 'calendar', 'tiles', 'map'].includes(S.chart)) els.push(tabs(tl('cells'), S.cells, ['scale', 'full', 'tile'].map((v) => ({ value: v, label: tl(v) })), (v) => own('cells', v)));
      // só as peças em formas têm fundo pra ligar
      if (S.chart === 'letters' || (textured && (S.fill === 'shapes' || S.fill === 'mixed'))) els.push(createToggleSwitch({ label: tl('ground'), value: S.ground, onChange: (v) => ((S.opts.ground = v), own('ground', v)) }).el);
      if (textured) els.push(...matterControls());
      return els.length ? createSection(tl('look'), els, { id: 'da-look' }) : '';
    }

    /** O que só vale pra alguns preenchimentos: degradê e foto. */
    function matterControls() {
      const kind = S.fill === 'auto' ? CHARTS[S.chart].fill || (isArt() ? 'flat' : 'riot') : S.fill;
      const els = [];
      if (kind === 'fade' || kind === 'riot') els.push(choose('fadeTo', tl('fadeTo'), D.OPTS.fadeTo.map((v) => ({ value: v, label: tl('t_' + v) }))), slide('fadeAt', tl('fadeAt')));
      if (kind === 'fade') els.push(whole('fadeTurn', tl('fadeTurn'), (v) => `${v}°`));
      if (kind === 'photo') els.push(...photoControls(), tabs(tl('photoHow'), opt('photoHow'), D.OPTS.photoHow.map((v) => ({ value: v, label: tl('h_' + v) })), (v) => (history.record(), set('photoHow', v))), slide('photoTint', tl('photoTint')), slide('photoZoom', tl('photoZoom'), { soft: true }));
      return els;
    }
    function photoControls() {
      const file = make('input');
      Object.assign(file, { type: 'file', accept: 'image/*,video/*', hidden: true });
      file.addEventListener('change', () => file.files[0] && usePhoto(file.files[0]));
      const els = [make('div', 'da-two', createButton({ label: tl('photoPick'), onClick: () => file.click() }).el, ...(photo.pic ? [createButton({ label: tl('photoDrop'), onClick: () => (history.record(), dropPhoto(), buildSidebar(), update()) }).el] : [])), file];
      if (photo.pic?.videoWidth) els.push(hint(tl('videoTip')));
      return els;
    }
    /** Luz e o que fica atrás da arte. */
    function lightSection() {
      const els = [];
      if (!CHARTS[S.chart].lit) els.push(flip('adds', tl('adds')));
      els.push(choose('back', tl('back2'), D.OPTS.back.map((v) => ({ value: v, label: tl('b_' + v) })), true));
      if (opt('back') !== 'none') els.push(slide('backSize', tl('backSize'), { soft: true }));
      return createSection(tl('lightT'), els, { id: 'da-light' });
    }

    // visuais prontos: a miniatura já sai com os dados da pessoa
    function looksSection() {
      const grid = make('div', 'da-tiles da-looks');
      if (!looksOpen) return createSection(tl('looks'), [grid], { id: 'da-looks', collapsed: true, onToggleCollapse: (v) => ((looksOpen = !v), !v && buildSidebar()) });
      for (const [id, pt, en, v] of VISUALS) {
        const b = make('button', 'da-tile');
        const sample = v.sample || CHARTS[v.chart].sample;
        const [bg, colors] = themeColors(v.theme);
        const key = 'visual' + JSON.stringify([id, S.data ? [S.data.length, S.data.slice(0, 300), S.map, S.prep] : 0, getLang()]);
        const had = thumbs.get(key);
        const c = had?.c || make('canvas');
        if (!had) {
          c.width = 240;
          c.height = 170;
          const worn = wear(D.fresh(), id);
          queue.push({ c, b, key, more: { ...worn, background: bg, colors, opts: worn.opts, dressed: true, ...(S.data ? {} : { table: once(`${sample}|${getLang()}`, () => sampleTable(sample, getLang())), map: { name: -1, group: -1, vals: [], ...CHARTS[v.chart].map } }) } });
        } else b.classList.toggle('is-off', !!had.why), (b.title = had.why ? tl('no_' + had.why) : '');
        b.append(c, make('span', '', getLang() === 'en' ? en : pt));
        b.addEventListener('click', () => {
          history.record();
          mine.clear();
          if (!S.data && S.title == null) Object.assign(S, { sample, auto: true, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep });
          wear(S, id);
          S.edits = {};
          if (themes?.[v.theme]) applyTheme(v.theme, themes);
          open.family = familyOf(S.chart);
          pickText(null);
          (buildSidebar(), update(), eng.replay());
          history.record();
        });
        grid.append(b);
      }
      return createSection(tl('looks'), [hint(tl('looksTip')), grid], { id: 'da-looks', collapsed: false, onToggleCollapse: (v) => (looksOpen = !v) });
    }

    function symbolIcon(kind) {
      const c = make('canvas');
      c.width = c.height = 56;
      const fg = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#f4efe4';
      try {
        draw(c.getContext('2d'), { marks: [{ k: 'glyph', mine: true, x: 6, y: 6, w: 44, h: 44, kind, c: 0, g: null, size: 1, digit: 8, o: 0, tip: null }], W: 56, H: 56, ink: { ...inks('#0a0a0a', [fg]), bg: '#0a0a0a' }, u: 1, fill: 'flat', cell: 10, shapes: patternState.shapesAllowed, ground: false, round: 0, grow: null, beat: null, font: FONT, clear: true, cells: 'full', measure: () => 0, scale: 1 });
      } catch (err) {
        console.warn('símbolo', kind, err);
      }
      return c;
    }
    let slot = 0;
    function ladder() {
      const own = S.opts.own?.length ? S.opts.own : ['dot', 'ring', 'disc', 'full'];
      const save = (list) => (history.record(), (S.opts.own = list), buildSidebar(), update());
      slot = Math.min(slot, own.length - 1);
      const row = make('div', 'da-ladder');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', tl('ladder'));
      own.forEach((k, i) => {
        const b = make('button', 'da-rung' + (i === slot ? ' is-on' : ''), symbolIcon(k));
        b.setAttribute('aria-label', `${tl('ladder')}: ${i + 1}`);
        b.setAttribute('aria-pressed', String(i === slot));
        b.addEventListener('click', () => ((slot = i), buildSidebar()));
        row.append(b);
      });
      if (own.length < D.MAX_RUNGS) {
        const plus = make('button', 'da-rung da-plus', '+');
        plus.title = tl('addStep');
        plus.setAttribute('aria-label', tl('addStep'));
        plus.addEventListener('click', () => ((slot = own.length), save([...own, D.SYMBOLS[(D.SYMBOLS.indexOf(own.at(-1)) + 1) % D.SYMBOLS.length]])));
        row.append(plus);
      }
      const act = (text, label, off, go) => {
        const b = make('button', 'da-act', text);
        b.title = label;
        b.setAttribute('aria-label', label);
        b.disabled = off;
        b.addEventListener('click', go);
        return b;
      };
      const move = (d) => () => {
        const list = [...own];
        [list[slot], list[slot + d]] = [list[slot + d], list[slot]];
        slot += d;
        save(list);
      };
      const acts = make('div', 'da-acts', act('‹', tl('left'), slot === 0, move(-1)), act('›', tl('right'), slot === own.length - 1, move(1)), act('×', tl('dropStep'), own.length < 2, () => save(own.filter((_, i) => i !== slot))));
      const all = make('div', 'da-symbols');
      all.setAttribute('role', 'group');
      all.setAttribute('aria-label', tl('pick'));
      for (const k of D.SYMBOLS) {
        const b = make('button', 'da-sym' + (own[slot] === k ? ' is-on' : ''), symbolIcon(k));
        b.setAttribute('aria-label', k.replace('k:', ''));
        b.addEventListener('click', () => save(own.map((v, i) => (i === slot ? k : v))));
        all.append(b);
      }
      // os sliders do degrau escolhido
      const formKey = own[slot].startsWith('k:') ? own[slot].slice(2) : D.TWIN[own[slot]] || 's:' + own[slot];
      const editor = createFormEditor({
        alone: true,
        keys: () => [formKey],
        name: (k) => (k.startsWith('s:') ? tl('ladder') + ' ' + (slot + 1) : t('shape_' + k)),
        icon: () => symbolIcon(own[slot]),
        changed: () => {
          [...row.children].forEach((b, i) => own[i] && b.replaceChildren(symbolIcon(own[i])));
          update();
        },
      });
      return make('div', 'control', make('div', 'da-filter-top', make('span', 'control-label', tl('ladder')), acts), row, all, editor.el);
    }
    function symbolSection() {
      if (['glyphs', 'symbolBy', 'sizeLo', 'turnLo', 'seeLo'].every((k) => !alive(k))) return '';
      const els = !alive('glyphs') ? [] : [
        createSelect({
          label: tl('glyphs'), value: opt('glyphs'), options: D.SETS.map((v) => ({ value: v, label: tl(v === 'own' ? 'ownSet' : v) })),
          onChange: (v) => {
            history.record();
            if (v === 'own' && !S.opts.own?.length) (S.opts.own = ['bit', 'disc', 'k:asterisk', 'k:burst', 'full']), (S.opts.climb = 'all');
            set('glyphs', v);
            buildSidebar();
          },
        }).el,
      ];
      if (alive('glyphs') && opt('glyphs') === 'own') els.push(ladder());
      if (alive('climb')) els.push(tabs(tl('climb'), opt('climb'), ['color', 'all'].map((v) => ({ value: v, label: tl('climb_' + v) })), (v) => (history.record(), set('climb', v), buildSidebar())));
      if (alive('symbolBy')) els.push(choose('symbolBy', tl('symbolBy'), byList()));
      if (alive('symbolCurve')) els.push(slide('symbolCurve', tl('symbolCurve'), { soft: true }));
      if (alive('steps')) els.push(whole('steps', tl('stepsN')));
      if (alive('order')) els.push(whole('order', tl('order')));
      if (alive('warp')) els.push(slide('warp', tl('warp')));
      const deg = (v) => `${v}°`;
      /** Do menor ao maior valor. Quem manda e a curva só contam quando os dois são diferentes. */
      const span = (k, more) => {
        const kind = () => (opt(k + 'Lo') === opt(k + 'Hi') ? (opt(k + 'Lo') ? 1 : 0) : 2);
        const put = (key) => (v) => {
          const was = kind();
          set(key, v);
          if (kind() !== was) buildSidebarSoon();
        };
        const ends = [slide(k + 'Lo', tl('lo'), { ...more, put: put(k + 'Lo') }), slide(k + 'Hi', tl('hi'), { ...more, put: put(k + 'Hi') })];
        return kind() === 2 ? [...ends, choose(k + 'By', tl('by'), byList()), slide(k + 'Curve', tl('curve'), { soft: true })] : ends;
      };
      els.push(
        ...[['size', () => fold('size', tl('sizeT'), () => span('size', { soft: true }), `${Math.round(opt('sizeLo') * 100)}% – ${Math.round(opt('sizeHi') * 100)}%`)], ['turn', () => fold('turn', tl('turnT'), () => [...span('turn', { by: 1, show: deg }), ...(opt('turnLo') || opt('turnHi') ? [whole('turnSnap', tl('snap'), (v) => (v ? deg(v) : tl('free')))] : [])], `${opt('turnLo')}° – ${opt('turnHi')}°`)], ['see', () => fold('see', tl('seeT'), () => span('see'), `${Math.round(opt('seeLo') * 100)}% – ${Math.round(opt('seeHi') * 100)}%`)]].filter(([k]) => alive(k + 'Lo') || alive(k + 'Hi')).map((x) => x[1]())
      );
      return createSection(tl('symbols'), els, { id: 'da-symbols' });
    }

    function setSection() {
      const auto0 = (v) => (v ? String(v) : tl('autoN'));
      const list = {
        plan: () => whole('plan', tl('plan'), (v) => String(v + 1)),
        gap: () => slide('gap', tl('gap')), round: () => createSlider({ label: tl('round1'), min: 0, max: 100, step: 1, value: Math.round(S.round * 100), formatValue: pc, onChange: (v) => ((S.round = v / 100), update()) }).el,
        smooth: () => flip('smooth', tl('smooth')), mirror: () => flip('mirror', tl('mirror')), tidy: () => slide('tidy', tl('tidy')), spin: () => whole('spin', tl('spin'), (v) => `${v}°`), bend: () => slide('bend', tl('bend'), { soft: true }),
        weight: () => slide('weight', tl('weight'), { soft: true }), hole: () => slide('hole', tl('hole')), curve: () => flip('curve', tl('curveOn')), zero: () => flip('zero', tl('zero')),
        scale: () => choose('scale', tl('scaleBy'), ['same', 'each'].map((v) => ({ value: v, label: tl(v) }))), turns: () => whole('turns', tl('turns'), auto0), pieces: () => slide('pieces', tl('pieces'), { by: 1, show: String, step: 10 }), bins: () => whole('bins', tl('bins'), auto0),
        apart: () => flip('apart', tl('apart')), soft: () => slide('soft', tl('soft'), { soft: true }), overlap: () => slide('overlap', tl('overlap'), { soft: true }), levels: () => whole('levels', tl('levels')), sized: () => flip('sized', tl('sized')), trend: () => flip('trend', tl('trend')),
        log: () => choose('log', tl('log'), ['auto', 'yes', 'no'].map((v) => ({ value: v, label: tl(v) }))),
        goal: () => {
          const i = make('input', 'preset-name-input');
          i.inputMode = 'decimal';
          i.value = opt('goal') || '';
          i.placeholder = tl('autoN');
          i.addEventListener('input', () => { const v = parseFloat(i.value.replace(',', '.')); set('goal', Number.isFinite(v) && v > 0 ? v : 0); });
          return make('label', 'control', make('span', 'control-label', tl('goal')), i);
        },
      };
      const deg = (v) => `${v}°`;
      const pickOne = (k, label, rebuild) => () => choose(k, label, D.OPTS[k].map((v) => ({ value: v, label: valueName(k, v) })), rebuild);
      const swarm = S.chart === 'cosmos';
      const groups = swarm && (opt('form') === 'groups' || (opt('form') === 'auto' && tableNow().rows.length * Math.max(1, rolesOf(tableNow(), mapAfter()).vals.length) < 400));
      Object.assign(list, {
        form: pickOne('form', tl('form'), true), dots: pickOne('dots', tl('dotsT')), strand: pickOne('strand', tl('strandT'), true), figure: pickOne('figure', tl('figure')), stretch: pickOne('stretch', tl('stretch')), area: pickOne('area', tl('area')), globe: pickOne('globe', tl('globeT')), wall: pickOne('wall', tl('wallT')),
        lean: () => slide('lean', tl('lean'), { by: 1, show: deg, rule: swarm ? [0, 90] : D.OPTS.lean }), orbit: () => flip('orbit', tl('orbit')), tie: () => flip('tie', tl('tie')), ground: () => flip('ground', tl('ground')),
        loupes: () => whole('loupes', tl('loupes'), (v) => (v ? String(v) : tl('none')), { put: (v) => { const was = !opt('loupes'); set('loupes', v); if (was !== !v) buildSidebarSoon(); } }), folds: () => whole('folds', tl('folds')), bands: () => slide('bands', tl('bands'), { by: 10, show: (v) => String(v / 10) }), rills: () => whole('rills', tl('rills')),
      });
      for (const k of ['density', 'tall', 'zoom', 'sheer', 'glow', 'trail', 'blur', 'split', 'shine', 'tint', 'melt', 'pull']) list[k] = () => slide(k, tl(k), { soft: true });
      for (const k of ['panX', 'panY', 'focus', 'loupeSize']) list[k] = () => slide(k, tl(k));
      list.zoomIn = () => slide('zoomIn', tl('zoomIn'), { by: 10, show: (v) => `${v / 10}×` });
      if (swarm) Object.assign(list, { weight: () => slide('weight', tl('dotSize'), { soft: true }), sizeLo: () => slide('sizeLo', tl('dotLo'), { soft: true }), sizeHi: () => slide('sizeHi', tl('dotHi'), { soft: true }) });
      // o que não vale nesta formação não aparece
      const off = new Set(groups ? ['sizeLo', 'sizeHi', 'tall', 'spin', 'lean', 'orbit', 'focus', 'blur'] : swarm ? ['density'] : S.chart === 'micro' && !opt('loupes') ? ['loupeSize', 'zoomIn'] : []);
      const els = [...new Set(CHARTS[S.chart].use)].filter((k) => list[k] && alive(k) && !off.has(k)).map((k) => list[k]());
      if ((uses('sort') || isArt()) && alive('sort')) els.push(choose('sort', tl('sort'), D.OPTS.sort.map((v) => ({ value: v, label: tl('s_' + v) }))));
      if (uses('top') && alive('top')) els.push(whole('top', tl('top'), (v) => (v ? String(v) : tl('all'))));
      return els.length ? createSection(tl('set'), els, { id: 'da-set' }) : null;
    }

    function textSection() {
      const field = (k, label, most = 300, area) => {
        const i = make(area ? 'textarea' : 'input', area ? 'control-textarea' : 'preset-name-input');
        i.maxLength = most;
        i.value = k === 'prefix' || k === 'suffix' ? S[k] : headNow(k);
        if (area) i.rows = 2;
        i.addEventListener('input', () => ((S[k] = i.value), update()));
        return make('label', 'control', make('span', 'control-label', label), i);
      };
      const fontList = (none) => [{ value: '', label: none }, ...ownFonts().map((n) => ({ value: 'own:' + n, label: n }))];
      const file = make('input');
      file.type = 'file';
      file.accept = '.ttf,.otf,.woff,.woff2';
      file.hidden = true;
      file.addEventListener('change', async () => {
        try {
          const v = await addFont(file.files[0]);
          (history.record(), (S.font = v), buildSidebar(), update());
        } catch (err) {
          console.warn('Dataviz: fonte', err);
          showToast(tl('fontBad'), { kind: 'error' });
        }
      });
      const els = [
        field('title', tl('title'), 300, true), field('sub', tl('sub'), 300, true), field('source', tl('credit')),
        make('div', 'da-two', field('prefix', tl('prefix'), 12), field('suffix', tl('suffix'), 12)),
        choose('cover', tl('cover'), D.OPTS.cover.map((v) => ({ value: v, label: tl('cover_' + v) })), true),
        ...(opt('cover') !== 'none' ? [flip('guard', tl('guard'))] : []),
        hint(tl('textTip')),
        fold('type', tl('titleFont').split(' ')[0], () => [
          createSelect({ label: tl('titleFont'), value: S.titleFont, options: fontList(tl('auto')), onChange: (v) => (history.record(), (S.titleFont = v), update()) }).el,
          createSelect({ label: tl('font'), value: S.font, options: fontList('Space Grotesk'), onChange: (v) => (history.record(), (S.font = v), update()) }).el,
          createButton({ label: tl('addFont'), onClick: () => file.click() }).el, file,
          slide('titleSize', tl('titleSize'), { soft: true }), whole('titleWeight', tl('titleWeight'), String, { step: 100 }), slide('titleGap', tl('titleGap')),
          slide('subSize', tl('subSize'), { soft: true }), slide('textSize', tl('textSize'), { soft: true }), slide('legendSize', tl('legendSize'), { soft: true }), slide('sourceSize', tl('sourceSize'), { soft: true }),
        ]),
        fold('place', tl('margin'), () => [
          tabs(tl('align'), opt('align'), ['l', 'c', 'r'].map((v) => ({ value: v, label: tl('a' + v) })), (v) => (history.record(), set('align', v))),
          slide('margin', tl('margin'), { soft: true }), slide('shiftX', tl('shiftX')), slide('shiftY', tl('shiftY')),
        ]),
        flip('values', tl('showValues')), flip('axis', tl('showAxis')), flip('legend', tl('showLegend')), flip('short', tl('short')),
      ];
      if (Object.keys(S.edits).length) els.push(createButton({ label: tl('restore'), onClick: () => (history.record(), (S.edits = {}), pickText(null), buildSidebar(), update()) }).el);
      return createSection(tl('text'), els, { id: 'da-text' });
    }

    /** Painéis em volta da peça, ligados a ela por linhas. */
    function aidSection() {
      const where = opt('aid');
      const els = [tabs(tl('aidWhere'), where, ['none', 'side', 'foot', 'both'].map((v) => ({ value: v, label: tl('aid_' + v) })), (v) => (history.record(), set('aid', v), buildSidebar()))];
      if (where !== 'none') {
        els.push(
          tabs(tl('aidLook'), opt('aidLook'), ['hud', 'clean'].map((v) => ({ value: v, label: tl('aid_' + v) })), (v) => (history.record(), set('aidLook', v), buildSidebar())),
          slide('aidSize', tl('aidSize')),
          fold('links', tl('links'), () => [
            whole('links', tl('linksN'), (v) => (v ? String(v) : tl('none'))),
            choose('linkBy', tl('linkBy'), ['high', 'low', 'both', 'middle'].map((v) => ({ value: v, label: tl('l_' + v) }))),
            flip('aidNet', tl('aidNet')), flip('aidCross', tl('aidCross')),
          ], opt('links') ? String(opt('links')) : tl('none')),
          fold('panels', tl('aidPanels'), () => [...['Sum', 'Dist', 'Wave', 'Dial', 'Track'].map((k) => flip('aid' + k, tl('aid' + k))), ...(opt('aidLook') === 'hud' ? [flip('aidFrame', tl('aidFrame'))] : [])]),
        );
      }
      // a faixa vale mesmo sem painel
      const cut = (k) => slide(k, tl(k));
      els.push(cut('cutLo'), cut('cutHi'));
      return createSection(tl('aid'), els, { id: 'da-aid' });
    }
    function spaceSection() {
      if (CHARTS[S.chart].own3) return '';
      const z = S.space;
      const put = (k, v) => (history.record(), (z[k] = v), buildSidebar(), update());
      const els = [createToggleSwitch({ label: tl('threeOn'), value: z.on, onChange: (v) => put('on', v) }).el];
      if (z.on) {
        els.push(hint(tl('dragTip')), space('tilt', tl('tilt'), { by: 1, show: (v) => `${v}°` }), space('turn', tl('turn'), { by: 1, show: (v) => `${v}°` }), space('height', tl('height'), { soft: true }), createToggleSwitch({ label: tl('flat3'), value: z.even, onChange: (v) => put('even', v) }).el);
        if (!z.even) els.push(space('contrast', tl('heightC'), { soft: true }), space('curve', tl('heightCurve'), { soft: true }));
        els.push(tabs(tl('wall'), z.wall, D.SPACE_OPTS.wall.map((v) => ({ value: v, label: tl('w_' + v) })), (v) => put('wall', v)));
        if (z.wall !== 'block') els.push(space('glass', tl('glass')));
        els.push(space('fog', tl('fog')), createSlider({ label: tl('blur'), min: 0, max: 200, step: 1, value: z.blur, onChange: (v) => { const was = z.blur; z.blur = v; if (!was !== !v) buildSidebarSoon(); update(); } }).el);
        if (z.blur) els.push(space('focus', tl('focus')));
        els.push(tabs(tl('move3'), z.move, [['none', 'still'], ['sway', 'sway'], ['full', 'full3']].map(([v, k]) => ({ value: v, label: tl(k) })), (v) => put('move', v)));
        if (z.move === 'sway') els.push(space('swing', tl('swing'), { by: 1, show: (v) => `${v}°` }));
      }
      return createSection(tl('three'), els, { id: 'da-3d' });
    }
    let soonTimer = 0;
    // no meio de um arraste o painel não pode ser trocado embaixo do dedo
    const buildSidebarSoon = () => {
      clearTimeout(soonTimer);
      const go = () => mounted === me && buildSidebar();
      if (sidebar.querySelector('.dragging')) addEventListener('pointerup', () => (soonTimer = setTimeout(go, 30)), { once: true });
      else soonTimer = setTimeout(go, 250);
    };

    /** Arrastar o fundo gira a peça? */
    const canTurn = () => S.space.on || !!CHARTS[S.chart].own3;
    const isMoving = () => S.motion !== 'none' || S.live || (S.space.on && S.space.move !== 'none') || (S.fPulse > 0 && true);
    function motionSection() {
      const kinds = ['none', 'grow', ...(canRace({ ...S, table: tableNow(), map: mapAfter() }) ? ['race'] : [])];
      const els = [
        tabs(tl('enter'), kinds.includes(S.motion) ? S.motion : 'none', kinds.map((v) => ({ value: v, label: tl('m_' + v) })), (v) => (history.record(), (S.motion = v), buildSidebar(), update())),
        createToggleSwitch({ label: tl('live'), value: S.live, onChange: (v) => (history.record(), (S.live = v), buildSidebar(), update()) }).el,
      ];
      if (S.live && isArt()) els.push(choose('wave', tl('wave'), D.WAVES.map((v) => ({ value: v, label: tl('v_' + v) }))), slide('force', tl('force'), { soft: true }));
      if (S.live) els.push(createSlider({ label: tl('loops'), min: 1, max: 8, step: 1, value: S.turns, onChange: (v) => ((S.turns = v), update()) }).el);
      if (isMoving()) els.push(createSlider({ label: tl('seconds'), min: 2, max: 30, step: 1, value: S.seconds, formatValue: (v) => `${v} s`, onChange: (v) => ((S.seconds = v), update()) }).el, createButton({ label: tl('replay'), onClick: () => (eng.setPaused(false), eng.replay()) }).el);
      return createSection(tl('motion'), els, { id: 'da-motion' });
    }

    // ---- Sorte
    async function lucky() {
      mine.clear();
      history.record();
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      const some = (p) => Math.random() < p;
      const keys = Object.keys(themes || {}).filter((k) => k !== 'blank');
      const art = FAMILIES[0][1];
      const rest = FAMILIES.slice(1).flatMap(([, l]) => l);
      for (let i = 0; i < 12; i++) {
        const chart = pick(some(0.75) ? art : rest);
        const sample = CHARTS[chart].sample;
        S.chart = chart;
        if (!S.data) Object.assign(S, { sample: some(0.3) ? pick(Object.keys(SAMPLES)) : sample, auto: true, title: null, sub: null, source: null, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep });
        S.edits = {};
        if (!S.data && tryChart(chart)) S.sample = sample;
        if (!tryChart(chart)) break;
      }
      if (keys.length) applyTheme(pick(keys), themes);
      const glyphs = pick(['mix', 'mix', 'kata', 'round', 'square', 'line', 'cross', 'leaf', 'star', 'stairs', 'own', 'own']);
      const grown = some(0.35);
      S.opts = {
        tones: pick(['steps', 'steps', 'blend', 'blend', 'wash']), glyphs, flip: some(0.15), contrast: pick([1, 1, 1.3, 1.8]), colorCurve: pick([1, 1, 0.7, 1.5]),
        steps: pick([4, 4, 6, 8]), order: pick([0, 1, 2, 3, 4]), warp: some(0.2) ? pick([0.6, 1.2, 2]) : 0, plan: pick([0, 1, 2, 3]), wave: pick(D.WAVES),
        ...(glyphs === 'own' && { own: Array.from({ length: pick([3, 4, 5]) }, () => pick(D.SYMBOLS)), climb: pick(['all', 'all', 'color']) }),
        ...(grown && { sizeLo: pick([0.1, 0.25, 0.4]), sizeHi: pick([1.1, 1.4, 1.8]) }), ...(some(0.25) && { turnHi: pick([90, 180, 270, 360]) }),
      };
      S.cell = pick([10, 13, 16, 16, 20, 26]);
      S.fill = pick(['auto', 'auto', 'riot', ...D.FILLS.filter((v) => v !== 'photo')]);
      S.space = { ...D.SPACE, on: some(0.3), tilt: pick([40, 48, 55, 62]), turn: pick([20, 35, 45, 60, 315, 330]), height: pick([0.8, 1, 1.4, 1.8]), contrast: pick([1, 1.4]), wall: pick(['blend', 'blend', 'fade', 'none']), fog: some(0.3) ? 0.6 : 0, blur: some(0.25) ? pick([20, 40]) : 0, move: some(0.3) ? 'sway' : 'none' };
      S.live = true;
      rollFinish(S, 0.2);
      open.family = familyOf(S.chart);
      pickText(null);
      buildSidebar();
      update();
      eng.replay();
      history.record();
    }

    // ---- exportar
    let saving = false;
    let pngBtn;
    let recBtn;
    async function savePng() {
      if (saving) return;
      saving = true;
      try {
        await saveImage(await eng.exportPNG(getPngSize(), { clear: wantsClear() }), `kata-dataviz-${S.chart}.png`);
        flashExportSuccess(pngBtn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        saving = false;
      }
    }
    const recLabel = (text) => recBtn.el.isConnected && (recBtn.el.querySelector('.control-button-label').textContent = text);
    function setMoving() {
      if (isMoving()) return;
      if (isArt()) S.live = true;
      else S.motion = 'grow';
      buildSidebar();
      update();
    }
    async function record() {
      if (eng.isBusy()) return;
      setMoving();
      recBtn.el.classList.add('vt-recording');
      try {
        const res = await eng.recordLoop(videoSize(ratioNow()), (p) => recLabel(tl('rec', { n: Math.round(p * 100) })));
        if (res) {
          downloadBlob(res.blob, `kata-dataviz-${S.chart}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
          flashExportSuccess(recBtn.el);
        }
      } catch (err) {
        console.error(err);
        showToast(tl('videoFail'), { kind: 'error' });
      } finally {
        recBtn.el.classList.remove('vt-recording');
        recLabel(tl('video'));
      }
    }

    // ---- painel
    function buildSidebar() {
      const top = sidebar.scrollTop;
      cleanTheme?.();
      cleanTheme = null;
      sidebar.innerHTML = '';
      const frame = createFrameTilePicker({
        options: frameOptions(), value: isFull() ? 'full' : S.format,
        onChange: (v) => {
          S.format = v;
          buildSidebar();
          withViewTransition(() => (relayout(), history.recordSoon()), { element: wrap, name: 'format-preview' });
        },
      });
      sidebar.append(createSection(t('formatSectionTitle'), [frame.el], { id: 'format' }));
      if (themes) {
        const theme = createPatternTheme({ themes, onChange: () => (buildSidebar(), update()) });
        cleanTheme = theme.destroy;
        sidebar.append(createSection(t('themeSectionTitle'), [theme.el], { id: 'theme' }));
      }
      const charts = chartSection();
      sidebar.append(looksSection(), sourceSection(), charts, lookSection());
      startThumbs();
      if (usesGlyphs()) sidebar.append(symbolSection());
      const own = setSection();
      if (own) sidebar.append(own);
      sidebar.append(lightSection(), aidSection(), spaceSection(), motionSection(), textSection(), prepSection());
      if (!isArt() || CHARTS[S.chart].fills || opt('glyphs') === 'kata') {
        const shapes = createShapeToggleGrid({ label: t('shapesSection'), shapes: { ...SHAPES, ...buildCustomShapeDefs(patternState.customShapes) }, value: patternState.shapesAllowed, onChange: (v) => ((patternState.shapesAllowed = v), update()) });
        sidebar.append(createSection(t('shapesSection'), [shapes.el], { id: 'shapes' }));
      }
      sidebar.append(createSection(t('colorsSection'), createPatternColors({ onChange: update, onRebuild: buildSidebar }), { id: 'colors' }));
      sidebar.append(createFinishSection({ state: S, update, rebuild: buildSidebar, svg: true, moves: isMoving, extra: [createToggleSwitch({ label: tl('crisp'), value: S.crisp, onChange: (v) => ((S.crisp = v), update()) }).el] }), picker);

      pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      const wasBusy = recBtn?.el.classList.contains('vt-recording');
      recBtn = createButton({ label: tl('video'), variant: 'primary', onClick: record });
      recBtn.el.classList.toggle('vt-recording', !!wasBusy);
      const svgBtn = createButton({
        label: 'SVG',
        onClick: async () => {
          try {
            downloadBlob(await eng.exportSVG(isClear()), `kata-dataviz-${S.chart}.svg`);
            flashExportSuccess(svgBtn.el);
          } catch (err) {
            console.error(err);
            showToast(tl('pngFail'), { kind: 'error' });
          }
        },
      });
      const gifBtn = createGifButton({ canvas: () => canvas, name: () => `kata-dataviz-${S.chart}`, seconds: () => Math.min(8, S.seconds), locked: () => eng.isBusy(), play: setMoving });
      const dock = createDock({ history, preset: mine.select(), savePreset: mine.saveButton(), deletePreset: mine.deleteButton(), lucky: createButton({ label: tl('lucky'), onClick: lucky }), make: [], other: [svgBtn, gifBtn], png: pngBtn, video: recBtn, studio: { still: () => eng.exportPNG(getPngSize()), canvas: () => canvas, seconds: () => S.seconds, play: setMoving } });
      sidebar.append(dock);
      exportSection = createExportSection({
        ratio: ratioNow, video: true, toTexture: (long) => eng.exportPNG(long), clear: true,
        extra: createOuts({
          eng, name: () => `kata-dataviz-${S.chart}`, table: tableNow, size: (long) => sizeFor(ratioNow(), long), seconds: () => S.seconds, moving: () => true,
          info: () => ({ ratio: ratioNow(), bg: eng.inkOf('bg'), fg: eng.inkOf('fg'), title: headNow('title'), sub: headNow('sub'), source: headNow('source') }),
          record: async () => (setMoving(), (await eng.recordLoop(videoSize(ratioNow()), null, true))?.blob),
        }),
      });
      sidebar.append(exportSection.el);
      history.refresh();
      orderSections(sidebar);
      sidebar.scrollTop = top;
    }

    // ---- mão na arte: ler valor, mexer nos textos, girar o 3D
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    const outline = (hit, cls) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      p.setAttribute('class', cls);
      p.setAttribute('points', hit.corners.map(([x, y]) => `${x * 100},${y * 100}`).join(' '));
      return p;
    };
    veil.setAttribute('viewBox', '0 0 100 100');
    veil.setAttribute('preserveAspectRatio', 'none');
    let over = null;
    function mark() {
      const list = [];
      if (over && over.id !== chosen) list.push(outline(over, 'da-over'));
      const hit = chosen && eng.textAt(0, 0, chosen);
      if (hit) list.push(outline(hit, 'da-on'));
      veil.replaceChildren(...list);
    }
    const edit = (more) => {
      S.edits[chosen] = { ...S.edits[chosen], ...more };
      update();
    };
    function pickText(id) {
      chosen = id;
      over = null;
      bar.hidden = !id;
      if (!id) return void veil.replaceChildren();
      const hit = eng.textAt(0, 0, id);
      if (!hit) return void ((chosen = null), (bar.hidden = true), veil.replaceChildren());
      const e = () => S.edits[id] || {};
      const head = { title: 1, sub: 1, source: 1 }[id];
      const text = make('input', 'da-bar-text');
      text.maxLength = 300;
      text.value = head ? headNow(id) : e().t || hit.t;
      text.setAttribute('aria-label', tl('edText'));
      text.addEventListener('input', () => {
        if (!head) return edit({ t: text.value });
        S[id] = text.value;
        const field = [...sidebar.querySelectorAll('[data-section-id="da-text"] .control > input, [data-section-id="da-text"] textarea')][['title', 'sub', 'source'].indexOf(id)];
        if (field) field.value = text.value;
        update();
      });
      const size = createSlider({ label: tl('edSize'), min: 20, max: 600, step: 1, soft: true, def: 100, value: Math.round((e().s || 1) * 100), formatValue: pc, onChange: (v) => edit({ s: v / 100 }) }).el;
      const turn = createSlider({ label: tl('edTurn'), min: -180, max: 180, step: 1, value: e().r || 0, formatValue: (v) => `${v}°`, onChange: (v) => edit({ r: v }) }).el;
      const chips = make('div', 'da-bar-colors');
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', tl('edColor'));
      const ink = inks(...colorsNow());
      [['fg', ink.fg], ...ink.list.map((c, i) => [i, c])].slice(0, 9).forEach(([c, color]) => {
        const b = make('button', 'da-dot' + ((e().c ?? 'fg') === c ? ' is-on' : ''));
        b.style.background = color;
        b.setAttribute('aria-label', `${tl('edColor')} ${color}`);
        b.addEventListener('click', () => (history.record(), edit({ c }), chips.querySelector('.is-on')?.classList.remove('is-on'), b.classList.add('is-on')));
        chips.append(b);
      });
      const small = (label, go, cls = '') => {
        const b = make('button', 'da-bar-btn ' + cls, label);
        b.addEventListener('click', go);
        return b;
      };
      bar.replaceChildren(
        make('div', 'da-bar-row', text, small('×', () => pickText(null), 'is-close')),
        make('div', 'da-bar-row da-bar-sliders', size, turn),
        make('div', 'da-bar-row', chips, small(tl('back'), () => { history.record(); delete S.edits[id]; if (head) S[id] = null; update(); buildSidebar(); requestAnimationFrame(() => requestAnimationFrame(() => pickText(id))); }), small(tl('hide'), hideText))
      );
      bar.querySelector('.is-close').setAttribute('aria-label', tl('close'));
      bar.classList.toggle('is-low', hit.corners[0][1] < 0.5);
      mark();
    }
    function hideText() {
      if (!chosen) return;
      history.record();
      const id = chosen;
      pickText(null);
      S.edits[id] = { ...S.edits[id], hide: true };
      buildSidebar();
      update();
    }

    let hold = null;
    let lastKind = 'mouse';
    canvas.addEventListener('pointerdown', (e) => {
      lastKind = e.pointerType;
      if (e.button > 0 || missing) return;
      const [x, y] = at(e);
      const hit = eng.textAt(x, y);
      hold = { x, y, e0: [e.clientX, e.clientY], hit, id: e.pointerId, moved: false, was: chosen, edit: hit && { ...S.edits[hit.id] }, spin: opt('spin') || 0, turn: S.space.turn, tilt: S.space.tilt };
      if (e.pointerType === 'touch' && !(hit && hit.id === chosen) && !canTurn()) return;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const [x, y] = at(e);
      if (hold && hold.id === e.pointerId) {
        const [dx, dy] = [e.clientX - hold.e0[0], e.clientY - hold.e0[1]];
        if (!hold.moved && Math.hypot(dx, dy) < 5) return;
        const text = hold.hit && (e.pointerType !== 'touch' || hold.was === hold.hit.id);
        if (!hold.moved) {
          hold.moved = true;
          tip.hidden = true;
          if (text) (history.record(), chosen !== hold.hit.id && pickText(hold.hit.id));
          else if (canTurn()) history.record();
        }
        if (text) {
          const [mx, my] = eng.paperMove(x - hold.x, y - hold.y, hold.hit.head);
          chosen = hold.hit.id;
          edit({ x: (hold.edit.x || 0) + mx, y: (hold.edit.y || 0) + my });
        } else if (CHARTS[S.chart].own3) {
          S.opts.spin = Math.round((((hold.spin - (dx / box.w) * 180) % 360) + 360) % 360);
          update();
        } else if (S.space.on) {
          S.space.turn = Math.round((((hold.turn - (dx / box.w) * 180) % 360) + 360) % 360);
          S.space.tilt = Math.round(Math.min(84, Math.max(0, hold.tilt - (dy / box.h) * 90)));
          update();
        }
        return;
      }
      if (e.pointerType === 'touch') return;
      const hit = eng.textAt(x, y);
      if (hit?.id !== over?.id) (over = hit), mark();
      showTip(x, y, e.pointerType);
    });
    const release = (e) => {
      if (!hold || hold.id !== e.pointerId) return;
      const h = hold;
      hold = null;
      if (h.moved) {
        if (canTurn() && !h.hit) buildSidebar();
        history.record();
        return;
      }
      if (e.type === 'pointercancel') return;
      if (h.hit) pickText(h.hit.id);
      else if (chosen) pickText(null);
      else if (e.pointerType === 'touch') (showTip(h.x, h.y), setTimeout(() => (tip.hidden = true), 2600));
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => ((tip.hidden = lastKind !== 'touch'), over && ((over = null), mark())));
    // segurando um texto escolhido, ou girando o 3D, a página não rola junto
    canvas.addEventListener('touchmove', (e) => hold && (canTurn() || (hold.hit && hold.was === hold.hit.id)) && e.preventDefault(), { passive: false });
    function showTip(x, y) {
      const m = eng.hit(x, y);
      if (!m?.tip) return void (tip.hidden = true);
      const [name, group, value] = m.tip;
      tip.replaceChildren(...[make('b', '', String(value ?? '')), ...[name, group].filter(Boolean).map((s) => make('span', '', String(s)))]);
      tip.hidden = false;
      const r = wrap.getBoundingClientRect();
      const [w, h] = [tip.offsetWidth, tip.offsetHeight];
      const px = x * r.width;
      const py = y * r.height;
      tip.style.transform = `translate(${Math.round(Math.min(r.width - w - 6, Math.max(6, px + 14)))}px, ${Math.round(py - h - 14 < 6 ? py + 22 : py - h - 14)}px)`;
    }
    const onKey = (e) => {
      if (!chosen || document.querySelector('dialog[open]')) return;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.getAttribute('role') === 'slider';
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === 'Escape') pickText(null);
      else if (typing) return;
      else if (e.key === 'Delete' || e.key === 'Backspace') hideText();
      else if (step) {
        const k = (e.shiftKey ? 10 : 1) / Math.max(box.w, box.h);
        const now = S.edits[chosen] || {};
        edit({ x: (now.x || 0) + step[0] * k, y: (now.y || 0) + step[1] * k });
      } else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);

    // ---- soltar e colar em qualquer lugar da tela
    const isTable = (f) => /\.(csv|tsv|txt|json|xlsx)$/i.test(f.name) || /^(text\/|application\/json)/.test(f.type);
    const onDrop = (e) => {
      const f = [...(e.dataTransfer?.files || [])].find(isTable);
      if (!f) return;
      e.preventDefault();
      useFile(f);
    };
    root.addEventListener('drop', onDrop);
    const onPaste = (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') || document.querySelector('dialog[open]')) return;
      const f = [...(e.clipboardData?.files || [])].find(isTable);
      if (f) return void (e.preventDefault(), useFile(f));
      const text = e.clipboardData?.getData('text/plain') || '';
      if (!/[\t\n;,]/.test(text.trim())) return;
      const table = readText(text, getLang());
      e.preventDefault();
      if (!table) return showToast(tl('badPaste'), { kind: 'error' });
      useTable(table);
    };
    window.addEventListener('paste', onPaste);

    root.append(sidebar, stage);
    container.append(root);
    open.family = familyOf(S.chart);
    layoutBox();
    paint();
    buildSidebar();
    layoutBox();
    update();
    readPhoto();

    let raf = 0;
    const onResize = () => (cancelAnimationFrame(raf), (raf = requestAnimationFrame(relayout)));
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    const offLang = onLangChange(() => {
      resultTitle.textContent = t('tabData');
      pickText(null);
      thumbs.clear();
      missing = null;
      buildSidebar();
      update();
    });
    me.end = () => {
      offLang();
      offKeys();
      history.destroy();
      cleanTheme?.();
      clearTimeout(soonTimer);
      drop(idle);
      cancelAnimationFrame(raf);
      document.querySelector('dialog.da-sheet')?.close();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('paste', onPaste);
      eng.destroy();
    };
  },

  unmount() {
    mounted?.end?.();
    mounted = null;
  },
};
