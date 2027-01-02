// Aba Dataviz: uma tabela vira desenho. Cola, abre ou usa um exemplo; escolhe a
// peça; e cada canal (cor, símbolo, tamanho, giro, opacidade, altura) reage ao
// valor do jeito que a pessoa mandar.
import { fresh, freshTheme, remember, stale } from '../../core/shuffle.js';
import { canvasPresence } from '../../core/vivid.js';
import { opticFails } from './optics.js';
import { onOwnReady } from '../../core/ownArt.js';
import { createShapeUpload } from '../../ui/ownShape.js';
import { offDialog } from '../../ui/offDialog.js';
import { saveVector } from '../../core/vector.js';
import { createDial } from '../../ui/controls/dial.js';
import { createPad } from '../../ui/controls/pad.js';
import { createSpan } from '../../ui/controls/span.js';
import { switchOne } from '../../ui/switchList.js';
import { createOrbit } from '../../ui/controls/orbit.js';
import { optional } from '../../ui/optional.js';
import { CAMERA, VIEWS, ZOOM, cameraOf, panBy, zoomAt } from './camera.js';
import { tabPanel } from '../../ui/steps.js';
import { plain as plainText } from '../../core/find.js';
import { CHART_WORDS } from '../../core/nicknames.js';
import { rollFinish, finishOn, FINISH_ZERO } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { t, getLang, langNow, onLangChange, pick, say } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createFormEditor } from '../../ui/shapeForms.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createPatternColors, createPatternTheme } from '../../ui/patternEditors.js';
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
import { patternState, isPatternStateInitialized, markPatternStateInitialized, fileName } from '../../core/patternState.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { PRESETS } from '../../core/palette.js';
import { savePhoto, shrinkPhoto, loadPhoto } from '../../core/photos.js';
import { VISUALS, LOOK_GROUPS, groupOfLook, wear } from './visuals.js';
import { createBoard } from './board.js';
import { COVERS, PANELS, planGrid, valueList } from './plans.js';
import { FIGS, figForm, figList, figUsual } from './figs.js';
import { FIGURES } from '../../core/elastic.js';
import { NEAR_END, PIECES, pieceOption, reach, reachOf } from './knobs.js';
import { saveImage, isClear, wantsClear } from '../../core/saveImage.js';
import { getPngSize, getPngChoice, setPngSize, videoSize, sizeFor, PRINT_SIZES } from '../../core/exportSize.js';
import { revealBody } from '../../ui/holdPlace.js';
import { OWN_FONT, ANY_FONT, SYSTEM_FONTS, addFont, loadFonts, ownFonts, hasFont, fontCss, realWeights, canListFonts, localFonts, findLocalFonts, takeLocalFont } from '../../core/fonts.js';
import { pieceId, oneOf, canTint, infoOf } from './single.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { buildCustomShapeDefs } from '../grid-icons/generator.js';
import { createDataEngine, canRace, FONT } from './engine.js';
import { CHARTS, FAMILIES, DEFAULTS } from './layouts.js';
import { idleOf, partsNow, LOOK } from './matters.js';
import { tuneInk } from './fine.js';
import { SETS as GLYPH_SETS } from './art.js';
import { SAMPLES, sampleTable } from './samples.js';
import { ODDITIES, funOf, funOfLooks } from './oddities.js';
import { openTable, writeTable, readText, readFile, MAX_ROWS } from './parse.js';
import { HOW } from './reads.js';
import { rolesOf, frameOf, areaOfTime } from './frame.js';
import { prepare, OPS, PERIODS, JOINS, COUNTS, GAPS, MAX_FILTERS } from './prep.js';
import { draw, inks } from './draw.js';
import { openSheet } from './sheet.js';
import { tl, chartName, valueName } from './words.js';
import { takePreset } from '../../ui/examples.js';
import * as D from './state.js';
import { TEXTS, HAS, fontKey } from './type.js';

// zero apaga: estes ganham chave de ligar em vez de um slider que vai até o nada
const LAMPS = ['glow', 'blur', 'split', 'shine', 'tint', 'pull'];
const RATE = /pre[çc]o|price|m[ée]di[ao]|average|\bavg\b|\bmean\b|percent|porcent|taxa|\brate\b|%|平均|単価|価格|率|割合/i;
const LIGHTS = new Set(['glow', 'blur', 'split', 'shine', 'tint', 'sheer', 'focus']); // nas peças de luz, isto é luz e não forma
const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'shapeForms', 'customShapes', 'customShapeCounter'];
// abre numa capa: 8.760 pontos, um pra cada hora do ano
// os visuais prontos abrem com os mesmos assuntos
const FUN_LOOK = funOfLooks(VISUALS, CHARTS);
let S = Object.assign(wear(D.fresh(), 'sun'), { sample: FUN_LOOK.sun });
// no computador o primeiro grupo de cada aba já vem aberto; no celular a lista cabe inteira na folha
let open = { tab: '', pick: 'looks', text: 'title', item: false, family: 'flat', looks: null, folds: new Set(innerWidth > 768 ? ['d-table', 'l-cam', 'l-head', 'e-light'] : []), filters: false }; // o que está aberto no painel: não é da peça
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
/** Os visuais prontos seguem a paleta em uso. Só saem na cor deles quando a pessoa desliga a chave. */
const LOOKS_KEY = 'kata-looks-own-colors';
let looksMine = true;
try {
  looksMine = localStorage.getItem(LOOKS_KEY) !== '1';
} catch {
  // sem armazenamento: vale o de sempre
}
const themeColors = (k) => ((t) => [t.background, t.colors.map((c) => c.color)])(PRESETS[k]);
const familyOf = (chart) => FAMILIES.find(([, list]) => list.includes(chart))?.[0] || 'flat';

function frameOptions() {
  return [
    { value: 'full', ratio: Math.max(0.4, Math.min(2.5, innerWidth / Math.max(1, innerHeight))), label: t('gradientFrameFull'), caption: t('frameFullShort') },
    { value: 'square', ratio: EXPORT_FRAME_RATIOS.square, label: t('exportFrame_square'), caption: '1:1' },
    { value: 'portrait', ratio: EXPORT_FRAME_RATIOS.portrait, label: t('exportFrame_portrait'), caption: '4:5' },
    { value: 'poster', ratio: EXPORT_FRAME_RATIOS.poster, label: t('exportFrame_poster'), caption: '2:3' },
    { value: 'paper', ratio: EXPORT_FRAME_RATIOS.paper, label: t('exportFrame_paper'), caption: PRINT_SIZES.map((p) => p[0]).filter((s) => s === 'A4' || s === 'A3').join(', ') || 'A4' },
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
const demo = (id) => once(`${id}|${langNow()}`, () => sampleTable(id, getLang(), langNow() === 'ja' ? say : null));
const FUN = funOf(CHARTS);
const rawTable = () => (S.data ? once(S.data, () => openTable(S.data)) : demo(S.sample));
/** O que a arte precisa contar pra não enganar: média, contagem, filtro. */
function aboutNow() {
  const p = S.prep;
  const raw = rawTable();
  const list = [];
  if (p.period === 'none' && p.filters.some((f) => f.v !== '' && f.v != null)) {
    const n = tableNow().rows.length;
    if (n < raw.rows.length) list.push(tl('kept', { n: n.toLocaleString(getLang()), all: raw.rows.length.toLocaleString(getLang()) }));
  }
  if (S.data && ['mean', 'max', 'min', 'median', 'count'].includes(p.join)) {
    const at = rolesOf(raw, mapNow()).name;
    if (at >= 0 && new Set(raw.rows.map((r) => r[at])).size < raw.rows.length) list.push(tl('j_' + p.join));
  }
  return list.join(', ');
}
const isOwnMap = () => S.map.name !== -1 || S.map.group !== -1 || S.map.vals.length > 0;
function mapNow(chart = S.chart) {
  const c = CHARTS[chart];
  return !S.data && !isOwnMap() && c?.map && c.sample === S.sample ? { name: -1, group: -1, vals: [], ...c.map } : S.map;
}
function tableNow() {
  const table = rawTable();
  const p = S.prep;
  const plain = !p.filters.length && p.period === 'none' && p.count === 'raw' && p.gaps === 'gap' && !p.flip && !['min', 'median', 'each'].includes(p.join);
  if (plain) return table;
  const map = mapNow();
  return once(JSON.stringify([S.data ? S.data.length + S.data.slice(0, 200) : S.sample, getLang(), p, map]), () => prepare(table, p, rolesOf(table, map), getLang()));
}
const mapAfter = () => (S.prep.flip ? { name: -1, group: -1, vals: [] } : mapNow());
function headNow(k) {
  if (S[k] != null) return S[k];
  if (S.data) return k === 'sub' ? measured() : '';
  const c = CHARTS[S.chart];
  if (k === 'sub' && c?.sub && c.sample === S.sample) return pick(c.sub);
  return rawTable()[k] || '';
}
/** O que os números da tabela da pessoa medem, quando a arte mostra uma coluna só. */
function measured() {
  const table = tableNow();
  if (!table?.rows.length) return '';
  const f = once('m' + JSON.stringify([S.data.length, S.data.slice(0, 200), S.map, S.prep]), () => frameOf(table, { map: mapAfter(), wide: 60 }));
  const what = f.counting ? '' : f.pivot ? f.measure : f.series.length === 1 ? f.series[0].name : '';
  // vários valores no mesmo nome viram um só: a arte conta como
  const c = rolesOf(table, mapAfter()).name;
  const joined = what && !f.pivot && c >= 0 && new Set(table.rows.map((r) => r[c])).size < table.rows.length;
  const how = { sum: 'sumOf', mean: 'meanOf' }[S.prep.join || 'sum'];
  return joined && how ? tl(how, { what }) : what;
}
/** Nome do arquivo, na língua da tela: o título dos dados e o gráfico. */
const nameNow = () => fileName(String(headNow('title')).trim().slice(0, 48) || 'dataviz', chartName(S.chart));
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
    loadFonts().then(() => D.FONTS.some((k) => S[k]) && mounted === me && update());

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
      // mede do alto: com a folha do formato anterior centralizada, a conta saía outra
      Object.assign(wrap.style, { aspectRatio: '', maxWidth: '' });
      stage.style.justifyContent = 'flex-start';
      void stage.offsetWidth;
      const cs = getComputedStyle(stage);
      const px = (k) => parseFloat(cs[k]) || 0;
      const w = Math.max(160, (stage.clientWidth || innerWidth) - px('paddingLeft') - px('paddingRight'));
      const top = wrap.getBoundingClientRect().top;
      const free = matchMedia('(min-width: 769px)').matches ? stage.getBoundingClientRect().top + stage.clientTop + stage.clientHeight - px('paddingBottom') - top : Infinity;
      stage.style.justifyContent = '';
      const h = Math.max(160, Math.min(free, innerHeight - top - sheetReserve() - px('paddingBottom') - 12) - pillRoom());
      return { w: Math.round(w), h: Math.round(h) };
    }
    /** A barrinha de vista fica embaixo da peça, no computador: guarda o lugar dela. */
    const pillRoom = () => (matchMedia('(min-width: 769px)').matches ? 53 : 0);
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
        Object.assign(wrap.style, { width: '', height: '', aspectRatio: String(r), maxWidth: `${Math.round((innerHeight * 0.78 - pillRoom()) * r)}px` });
        // offsetWidth: a medida sem o encolhimento do painel do celular, que borrava o 16:9
        const w = Math.max(80, wrap.offsetWidth);
        box = { w, h: Math.max(80, w / r) };
      }
      canvas.style.objectFit = document.fullscreenElement === wrap && !isFull() ? 'contain' : '';
    }
    function optionsNow() {
      const [background, colors] = colorsNow();
      const table = tableNow();
      const { on, ...space } = S.space;
      return {
        ...S, table, own: !!S.data, map: mapAfter(), background, colors, lang: getLang(),
        opts: { ...S.opts, agg: ['min', 'median', 'each'].includes(S.prep.join) ? 'sum' : S.prep.join },
        symbols: D.SYMBOLS, ja: langNow() === 'ja', about: aboutNow(), fonts: Object.fromEntries(TEXTS.map((k) => [k, fontNow(S[fontKey(k)])])), edits: Object.fromEntries(Object.entries(S.edits).map(([k, e]) => [k, e.f ? { ...e, f: fontNow(e.f) } : e])),
        photo: photo.pic, photoUrl: photo.url, title: headNow('title'), sub: headNow('sub'), source: headNow('source'), suffix: S.suffix || table.unit || '',
        font: fontNow(S.font), titleFont: fontNow(S.titleFont || S.font), shapes: patternState.shapesAllowed,
        space: { on, ...space }, ratio: ratioNow(), box, density: Math.min(2, devicePixelRatio || 1),
      };
    }
    function paint() {
      const o = optionsNow();
      noRows = !o.table.rows.length;
      if (noRows) return showNeed('rows');
      eng.setOptions(o);
      canvas.setAttribute('aria-label', [chartName(S.chart), o.title, o.sub].filter(Boolean).join('. '));
      requestAnimationFrame(() => mounted === me && (mark(), sayFit()));
    }
    function update() {
      paint();
      sayFolds();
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
    let noRows = false; // o filtro tirou todas as linhas: o aviso fica até voltar alguma
    function showNeed(why) {
      if (why === missing) return;
      missing = why;
      queueMicrotask(() => mounted === me && pill.paint());
      need.hidden = !why;
      canvas.style.visibility = why ? 'hidden' : '';
      if (!why) return;
      pickText(null);
      const p = make('p', '', tl('no_' + why));
      need.replaceChildren(p);
      // a tabela tem as colunas, só não estão escolhidas: um clique resolve
      const nums = S.data && ['two', 'points', 'sets', 'three'].includes(why) ? rolesOf(tableNow(), mapAfter()).nums : [];
      if (nums.length > Math.max(1, S.map.vals.length || (why === 'two' ? 1 : 0)) && S.map.vals.length) {
        const all = make('button', 'control-button control-button-primary', tl('useNums')(nums.length));
        all.addEventListener('click', () => (history.record(), (S.map.vals = []), buildSidebar(), update()));
        need.append(all);
      }
      if (why === 'card') {
        const b = make('button', 'control-button control-button-primary', tl('tryCard'));
        b.addEventListener('click', () => (showNeed(''), eng.retry()));
        need.append(b);
      } else if (why !== 'rows') {
        const b = make('button', 'control-button control-button-primary', tl('tryIt'));
        b.addEventListener('click', () => {
          history.record();
          Object.assign(S, { data: '', sample: FUN[S.chart], auto: true, title: null, sub: null, source: null, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep, edits: {} });
          (buildSidebar(), update());
        });
        need.append(b);
      }
    }
    eng.onMiss((why) => showNeed(noRows ? 'rows' : why));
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
    const cleanFont = { test: (v) => !v || ANY_FONT.test(v) };
    const capture = () => ({ d: structuredClone(S), p: pickPattern(PATTERN_KEYS) });
    const restore = (snap) => {
      mine.mark();
      pickText(null);
      S = D.tidy(snap?.d, cleanFont);
      restorePattern(snap?.p);
      mine.sync();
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
      actions: { lucky: () => lucky(), png: () => savePng(), pause: () => eng.setPaused(!eng.isPaused()), words: () => showWords('heads', !S.heads), chart: (id) => ((open.pick = 'charts'), (open.family = familyOf(id)), (open.tab = 'da-model'), id === S.chart ? buildSidebar() : pickChart(id)) },
      stage: () => wrap,
      forLink: (snap) => {
        const known = snap.p.shapesAllowed.filter((k) => Object.hasOwn(SHAPES, k));
        const { themeKey, background, colors } = snap.p;
        // fonte do computador da pessoa não viaja num link
        return { d: D.pack({ ...snap.d, ...Object.fromEntries(D.FONTS.map((k) => [k, ''])) }), p: { themeKey, background, colors, shapesAllowed: known.length ? known : ['disc'] } };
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
    const CROWD = new Set(Object.keys(CHARTS).filter((k) => ['sun', 'world', 'moon', 'primes'].includes(CHARTS[k].sample) || CHARTS[k].lit));
    const OWN_FILL = 'lines'; // a cor de cada grupo inteira, igual à legenda
    const FIELD = ['poster', 'stitch', 'terrain', 'globe', 'lens', 'currents', 'kinship', 'letters', 'mesh', 'relief', 'fan', 'heat'];
    /** name: nome do arquivo ('' quando foi colado). null = a mesma tabela, só editada. */
    let born = null; // o título que veio com o arquivo: é pra ele que o original volta
    function useTable(table, name = '') {
      history.record();
      table.own = true;
      // o exemplo que a pessoa editou continua com os mesmos nomes e grupos
      const was = !S.data && name === '' && rawTable().cols.length === table.cols.length ? rolesOf(rawTable(), mapNow()) : null;
      if (name !== null) Object.assign(S, { title: name, sub: name ? null : '', source: '' });
      if (name !== null) born = name;
      S.data = writeTable(table);
      S.map = { name: was ? was.name : -1, group: was ? (was.group < 0 ? -2 : was.group) : -1, vals: [] };
      S.prep = D.fresh().prep;
      if (((v) => v.length && v.every((i) => RATE.test(table.cols[i].name)))(rolesOf(table, S.map).vals)) S.prep.join = 'mean'; // preço não se soma
      S.edits = {};
      S.auto = false;
      for (const k of ['sort', 'top', 'cutLo', 'cutHi', 'goal', 'pivot']) delete S.opts[k];
      // tabela pequena num desenho feito pra milhares de valores vira meia dúzia de
      // peças soltas: entra num que fica cheio com poucos e mostra os nomes
      const roles = rolesOf(table, S.map);
      const names = roles.name >= 0 ? new Set(table.rows.map((r) => r[roles.name])).size : table.rows.length;
      const many = names * Math.max(1, roles.vals.length);
      if (name !== null && many < 80 && (CROWD.has(S.chart) || FIELD.includes(S.chart))) {
        // o primeiro desenho da tabela da pessoa é um que se lê: nomes e números na arte
        const when = roles.name >= 0 && (table.cols[roles.name].type === 'date' || areaOfTime([...new Set(table.rows.map((r) => r[roles.name]))]));
        S.chart = !when ? 'bars' : roles.group >= 0 || names > 24 ? 'line' : 'columns';
        S.opts = { values: true };
        S.look = '';
        // e limpo: brilho, granulado e textura são escolha da pessoa, nos Visuais prontos e em Efeitos
        S.fill = OWN_FILL;
        Object.assign(S, FINISH_ZERO);
      }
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
      const why = eng.thumb(small, { chart, opts: {}, map: S.map, later: true });
      return why === 'wait' ? '' : why || '';
    }
    const paintOptionsOnly = () => eng.setOptions(optionsNow());
    async function useFile(file) {
      try {
        // fonte solta na arte ou escolhida por engano: vira a letra do título
        if (/\.(ttf|otf|woff2?)$/i.test(file.name)) {
          const font = await addFont(file);
          history.record();
          S.titleFont = font;
          open.text = 'title';
          openTab('da-fonts');
          return void (update(), showToast(tl('fontIn'), { kind: 'success' }));
        }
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
        d.addEventListener('click', (e) => offDialog(e, d) && d.close());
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
    /** O valor de onde o ajuste saiu: o do visual escolhido, senão o do gráfico. */
    const homeOf = (k) => D.optOf({ opts: VISUALS.find(([id]) => id === S.look)?.[3].opts || {}, chart: S.chart }, k);
    const ruleOf = (k) => reachOf(S.chart, k, D.OPTS[k]);
    // Até onde o ajuste ainda muda o gráfico com esta tabela, este formato e este desenho.
    // Uma tabela enorme ou um celular lento param a procura no meio, e vale o que já se sabe.
    const reachMemo = new Map();
    function reachNow(k) {
      const key = JSON.stringify([k, thumbKey(S.chart), ratioNow(), { ...S.opts, [k]: 0 }]);
      if (reachMemo.has(key)) return reachMemo.get(key);
      if (reachMemo.size > 40) reachMemo.clear();
      const t0 = performance.now();
      const late = () => performance.now() - t0 > (k === 'cell' ? 320 : 160);
      let got = null;
      try {
        const q = optionsNow();
        const spot = (cell) => Math.log(90 / cell) / Math.log(22.5);
        const look = isTextured() ? cellLook(q) : (cell) => eng.sign({ ...q, cell });
        if (k === 'cell') got = reach((v) => look(90 / 22.5 ** v), 0, 1, 0.01, late, NEAR_END[S.chart] && !isTextured() ? spot(NEAR_END[S.chart]) : null);
        else got = reach((v) => eng.sign(q, { [k]: Math.round(v) }), 1, Math.min(D.OPTS[k][1], Math.max(2, q.table?.rows.length || 2)), 1, late);
      } catch {
        got = undefined; // não deu pra medir: vale a faixa inteira
      }
      // só dois desenhos e quase iguais: não vale um slider
      if (k === 'cell' && got && got[1] - got[0] < 0.05) got = null;
      // poucas arrumações possíveis: guarda uma de cada, e todo passo do slider muda o desenho
      if (k === 'cell' && got && !isTextured()) {
        const q = optionsNow();
        const [stops, n] = [[], 40];
        let was = null;
        let i = 0;
        for (; i <= n && !late(); i++) {
          const cell = +(90 / 22.5 ** (got[0] + ((got[1] - got[0]) * i) / n)).toFixed(1);
          const now = eng.sign({ ...q, cell });
          if (now !== was) stops.push(cell);
          was = now;
        }
        if (i > n && stops.length > 1 && stops.length < 30) got.stops = stops;
      }
      reachMemo.set(key, got);
      return got;
    }
    /**
     * A faixa de um ajuste da peça, cortada onde o desenho para de mudar com esta tabela:
     * doze elos por coluna não servem de nada se só cabem cinco. Conta demorada fica com
     * a faixa inteira, pra abrir o painel sem esperar.
     */
    const liveMemo = new Map();
    let liveLeft = 0;
    function liveRule(k, rule, always) {
      const [lo, hi, step] = rule || ruleOf(k);
      if ((CHARTS[S.chart].lit && !always) || !(hi > lo)) return [lo, hi, step];
      const key = JSON.stringify([k, thumbKey(S.chart), ratioNow(), { ...S.opts, [k]: 0 }, always && [S.title, S.font, S.titleFont]]);
      if (!liveMemo.has(key)) {
        if (liveMemo.size > 120) liveMemo.clear();
        const t0 = performance.now();
        const room = always ? 70 : Math.min(70, liveLeft);
        if (room < 8) return [lo, hi, step]; // já gastou o tempo deste painel: mede na próxima
        let got = null;
        try {
          const q = optionsNow();
          const tight = step || (hi - lo) / 60;
          const on = (v) => (step ? Math.round(v / step) * step : v);
          // gráfico pesado: só a primeira conta já diz que não dá pra procurar agora
          eng.sign(q, { [k]: on(lo) });
          if (always) {
            // um ajuste só, então mede mesmo em gráfico pesado: cinco contas acham o ponto
            const end = eng.sign(q, { [k]: hi });
            let [a, b] = [lo, hi];
            for (let i = 0; i < 5 && performance.now() - t0 < 400; i++) {
              const mid = (a + b) / 2;
              if (eng.sign(q, { [k]: mid }) === end) b = mid;
              else a = mid;
            }
            got = [lo, b];
          } else if (performance.now() - t0 < 14) got = reach((v) => eng.sign(q, { [k]: on(v) }), lo, hi, tight, () => performance.now() - t0 > room);
          // um passo de folga, e nunca menos que o valor de agora ou o de costume
          if (got) got = [lo, Math.min(hi, Math.max(on(got[1]), opt(k), D.optOf({ opts: {}, chart: S.chart }, k) || lo))];
        } catch {
          got = null;
        }
        liveLeft -= performance.now() - t0;
        liveMemo.set(key, got);
      }
      const at = liveMemo.get(key);
      return at && at[1] > lo ? [lo, at[1], step] : [lo, hi, step];
    }
    /** O preenchimento só aparece no desenho pronto: compara miniaturas. */
    function cellLook(q) {
      const seen = [];
      const c = Object.assign(document.createElement('canvas'), { width: 240, height: Math.round(240 / q.ratio) });
      const pen = c.getContext('2d', { willReadFrequently: true });
      return (cell) => {
        if (eng.thumb(c, { ...q, cell, space: null }) !== '') throw 0;
        // uns pixels soltos não contam: só é outro desenho quando dá pra ver
        const d = new Uint32Array(pen.getImageData(0, 0, c.width, c.height).data.buffer.slice(0));
        const same = (was) => {
          let n = 0;
          for (let i = 0; i < d.length; i++) n += (was[i] ^ d[i]) & 0xc0c0c0 ? 1 : 0;
          return n < d.length * 0.004;
        };
        const at = seen.findIndex(same);
        return at >= 0 ? at : seen.push(d) - 1;
      };
    }
    // no cosmos a transparência é 1 dividido pelo valor: abaixo de 1 nada mudava
    const sheerDots = () => slide('sheer', tl('sheer'), { rule: [0, 0.95], get: () => 1 - 1 / Math.max(1, opt('sheer') || 1), put: (v) => set('sheer', 1 / (1 - v)), def: 0 });
    const slide = (k, label, { get = () => opt(k), put = (v) => set(k, v), by = 100, rule = ruleOf(k), show = pc, soft, def, step = 1, single } = {}) =>
      createSlider({ label, single, min: Math.round(rule[0] * by), max: Math.round(rule[1] * by), step, value: Math.round(get() * by), formatValue: show, soft: !!soft, def: def ?? Math.round((homeOf(k) ?? (soft ? 1 : NaN)) * by), onChange: (v) => put(v / by) }).el;
    /** Um efeito que se liga e desliga: desligado é zero, e o valor volta ao ligar. */
    const lamp = (k, label, { rule = ruleOf(k) } = {}) => {
      const usual = Math.round((D.optOf({ opts: {}, chart: S.chart }, k) || 1) * 100);
      return switchOne(`dv:${S.chart}:${k}`, { label, min: 0, max: Math.round(rule[1] * 100), unit: '%', def: 0, start: usual, home: usual }, () => Math.round(opt(k) * 100), (v) => { const was = !opt(k); S.opts[k] = v / 100; if (k === 'density' && S.chart === 'squeeze' && was !== !v) buildSidebarSoon(); }, update);
    };
    /** Do menor ao maior numa barra só. */
    const range = (label, ka, kb, { by = 100, unit = '%', soft = false, say = null, names = [tl('lo'), tl('hi')], done = () => {} } = {}) => {
      const end = (k, name) => ({ value: Math.round(opt(k) * by), def: Math.round(D.optOf({ opts: {}, chart: S.chart }, k) * by), label: name });
      return createSpan({ label, from: end(ka, names[0]), to: end(kb, names[1]), min: Math.round(D.OPTS[ka][0] * by), max: Math.round(D.OPTS[ka][1] * by), unit, soft, say, onChange: (a, b) => ((S.opts[ka] = a / by), (S.opts[kb] = b / by), update(), done()) }).el;
    };
    /** O foco se escolhe na arte: clica no que deve ficar nítido. Três atalhos pra quem não quer mirar. */
    let aiming = null;
    function focusEls(get, put) {
      const near = (v) => (v > 0.66 ? 'near' : v > 0.33 ? 'mid' : 'far');
      const aim = createButton({
        label: tl(aiming ? 'aimNow' : 'aim'),
        onClick: () => {
          aiming = aiming ? null : (x, y) => {
            const v = eng.focusAt(x, y);
            aiming = null;
            if (v != null) (history.record(), put(v));
            canvas.classList.remove('is-aiming');
            (buildSidebar(), update());
          };
          canvas.classList.toggle('is-aiming', !!aiming);
          buildSidebar();
        },
      }).el;
      aim.classList.toggle('control-button-primary', !!aiming);
      aim.classList.add('da-aim');
      return [tabs(tl('sharp'), near(get()), ['near', 'mid', 'far'].map((v) => ({ value: v, label: tl('fo_' + v) })), (v) => (history.record(), put({ near: 1, mid: 0.5, far: 0 }[v]), update())), aim];
    }
    const turnOf = (k, label, rule = ruleOf(k)) => createDial({ label, min: rule[0], max: rule[1], value: Math.round(opt(k)), def: D.optOf({ opts: {}, chart: S.chart }, k) || 0, onChange: (v) => set(k, v) }).el;
    const whole = (k, label, show = String, more = {}) => slide(k, label, { by: 1, show, ...more });
    const space = (k, label, more = {}) => slide(k, label, { get: () => S.space[k], put: (v) => ((S.space[k] = v), update()), rule: D.SPACE_OPTS[k], def: Math.round(D.SPACE[k] * (more.by ?? 100)), ...more });
    const flip = (k, label, rebuild) => createToggleSwitch({ label, value: opt(k), onChange: (v) => (set(k, v), rebuild && buildSidebar()) }).el;
    const choose = (k, label, list, rebuild) => createSelect({ label, value: opt(k), options: list, onChange: (v) => (history.record(), set(k, v), rebuild && buildSidebar()) }).el;
    const tabs = (label, value, list, go) => createSegmented({ label, value, options: list, onChange: go }).el;
    const byList = () => ['value', 'row', 'col', 'centre', 'noise'].map((v) => ({ value: v, label: tl('by' + v[0].toUpperCase() + v.slice(1)) }));
    /** Um pedaço do painel que abre e fecha, dentro de uma seção. */
    let folds = [];
    const sayFolds = () => (folds = folds.filter((f) => f.now.isConnected)).forEach((f) => (f.now.textContent = f.say()));
    function fold(key, title, build, summary = '') {
      const box = make('div', 'da-fold');
      const head = make('button', 'da-fold-head', make('span', '', title), make('span', 'da-fold-now', typeof summary === 'function' ? summary() : summary));
      // o resumo do título acompanha o controle que está sendo mexido
      if (typeof summary === 'function') folds.push({ now: head.lastChild, say: summary });
      const isOpen = open.folds.has(key);
      head.setAttribute('aria-expanded', String(isOpen));
      box.classList.toggle('is-open', isOpen);
      head.addEventListener('click', () => {
        isOpen ? open.folds.delete(key) : open.folds.add(key);
        buildSidebar();
        const now = sidebar.querySelector(`[data-fold="${key}"]`);
        now?.querySelector('.da-fold-head').focus({ preventScroll: true });
        // abriu no pé do painel: desliza até aparecer o que tem dentro
        if (!isOpen && now) revealBody(now);
      });
      box.dataset.fold = key;
      box.append(head);
      if (isOpen) box.append(make('div', 'da-fold-body', ...build()));
      return box;
    }

    // ---- seções: cada aba é um assunto, e tudo daquele assunto mora nela
    /** Tabela, textos, números, escala e filtro. */
    function sourceSection() {
      const els = [
        fold('d-table', tl('table'), tableEls, S.data ? tl('own') : pick(SAMPLES[S.sample].name)),
        fold('d-text', tl('heads'), wordEls, S.heads ? headNow('title') : tl('hidden')),
        fold('d-nums', tl('tags'), numberEls, S.tags ? '' : tl('hidden')),
      ];
      const scale = scaleEls();
      if (scale.length) els.push(fold('d-scale', tl('scaleT'), () => scale));
      els.push(fold('d-order', tl(canSort() ? 'orderT' : 'mathT'), orderEls, () => (S.prep.filters.length ? tl('kept', { n: tableNow().rows.length.toLocaleString(getLang()), all: rawTable().rows.length.toLocaleString(getLang()) }) : '')));
      return createSection(tl('source'), els, { id: 'source' });
    }
    function tableEls() {
      const raw = rawTable();
      const now = tableNow();
      const cols = raw.cols.map((c, i) => ({ value: i, label: c.name || `${tl('column')} ${i + 1}` }));
      const roles = rolesOf(S.prep.flip ? raw : now, mapNow());
      const sampleSel = createSelect({
        label: tl('sample'),
        value: S.data ? 'own' : S.sample,
        options: [...(S.data ? [{ value: 'own', label: tl('own') }] : []), ...Object.entries(SAMPLES).map(([k, s]) => ({ value: k, label: pick(s.name) }))],
        onChange: (v) => {
          if (v === 'own') return;
          history.record();
          born = null;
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
      const remap = (k, v) => {
        history.record();
        const seen = (map) => frameOf(S.prep.flip ? raw : now, { map, wide: 60, lang }).pivot;
        const was = seen(mapNow());
        S.map = { ...mapNow(), [k]: v };
        // sem os grupos cabem várias colunas, mas só continua a que já estava na arte
        if (k !== 'vals' && was && !S.map.vals.length && !seen(S.map)) S.map.vals = roles.vals.slice(0, 1);
        (buildSidebar(), update());
      };
      const els = [sampleSel, row, make('p', 'da-size', size), hint(tl('files'))];
      if (raw.cols.length > 1) els.push(createSelect({ label: tl('name'), value: mapNow().name >= 0 ? mapNow().name : -1, options: [{ value: -1, label: `${tl('auto')}: ${raw.cols[roles.name]?.name || tl('none')}` }, ...cols], onChange: (v) => remap('name', +v) }).el);
      if (raw.cols.length > 2) els.push(createSelect({ label: tl('group'), value: mapNow().group, options: [{ value: -1, label: `${tl('auto')}: ${raw.cols[roles.group]?.name || tl('none')}` }, { value: -2, label: tl('none') }, ...cols], onChange: (v) => remap('group', +v) }).el);
      if (roles.nums.length > 1) {
        const chips = make('div', 'da-chips');
        chips.setAttribute('role', 'group');
        chips.setAttribute('aria-label', tl('values'));
        const used = frameOf(raw, { map: mapNow(), wide: 60, lang });
        const on = new Set(mapNow().vals.length ? roles.vals : used.pivot ? roles.vals.slice(0, 1) : roles.vals.filter((c) => used.series.some((s) => s.name === raw.cols[c].name)));
        for (const c of roles.nums) {
          const b = make('button', 'da-chip' + (on.has(c) ? ' is-on' : ''), raw.cols[c].name);
          b.setAttribute('aria-pressed', String(on.has(c)));
          b.addEventListener('click', () => {
            // com grupos cabe uma coluna por vez: o clique troca
            if (used.pivot) (on.clear(), on.add(c));
            else if (on.has(c) && on.size > 1) on.delete(c);
            else on.add(c);
            // preço, média e porcentagem não se somam: o conjunto vira média sozinho
            const rate = [...on].every((i) => RATE.test(raw.cols[i].name));
            if (rate && S.prep.join === 'sum') S.prep = { ...S.prep, join: 'mean' };
            else if (!rate && S.prep.join === 'mean' && !on.has(c)) S.prep = { ...S.prep, join: 'sum' };
            remap('vals', [...on].sort((a, b2) => a - b2));
          });
          chips.append(b);
        }
        els.push(make('div', 'control', make('span', 'control-label', tl('values')), chips));
      }
      // várias colunas de número: o gráfico de um valor só precisa saber o que fazer com elas
      if (roles.vals.length > 1 && alive('across')) els.push(choose('across', tl('across'), D.OPTS.across.map((v) => ({ value: v, label: tl('x_' + v) }))));
      const names = roles.name >= 0 ? raw.rows.map((r) => String(r[roles.name] ?? '')) : [];
      const again = names.length - new Set(names).size;
      if (again || S.prep.period !== 'none') els.push(createSelect({ label: tl('join'), value: S.prep.join, options: JOINS.map((v) => ({ value: v, label: tl('j_' + v) })), onChange: (v) => (history.record(), (S.prep.join = v), buildSidebar(), update(), eng.replay()) }).el);
      return els;
    }
    /** Os ajustes do gráfico que falam de número e de linha, não de desenho. */
    function scaleEls() {
      const els = setRows().filter(([k]) => ofData(k)).map(([, go]) => go());
      if (S.tags && parts().guide) els.push(slide('guide', tl('guide'), { show: (v) => (v ? `${v}%` : tl('none')) }));
      const ends = (a, b) => (a <= 0 && b >= 100 ? tl('all') : [a, b].map((v) => eng.said(v / 100) ?? `${v}%`).join(' – '));
      els.push(range(tl('cutT'), 'cutLo', 'cutHi', { names: [tl('cutLo'), tl('cutHi')], say: ends }));
      return els;
    }

    const canSort = () => (uses('sort') || isArt()) && alive('sort') && !['range', 'gel'].includes(S.chart);
    function orderEls() {
      const raw = rawTable();
      const p = S.prep;
      const put = (k, v) => (history.record(), (p[k] = v), buildSidebar(), update(), eng.replay());
      const els = [];
      if (canSort()) els.push(choose('sort', tl('sort'), D.OPTS.sort.map((v) => ({ value: v, label: tl('s_' + v) }))));
      if (uses('top') && alive('top')) els.push(...topSlider());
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
      els.push(pick('count', tl('count'), COUNTS, 'c_'));
      // só quando falta mesmo algum número, ou quando já está em uso
      if (p.gaps !== 'gap' || raw.cols.some((c, i) => c.type === 'num' && raw.rows.some((r) => r[i] == null))) els.push(pick('gaps', tl('gaps'), GAPS, 'g_'));
      els.push(createToggleSwitch({ label: tl('flipTable'), value: p.flip, onChange: (v) => put('flip', v) }).el);
      return els;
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
    // com prazo: um gráfico pesado animando nunca deixa o navegador livre
    const later = globalThis.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 90 }) : (fn) => setTimeout(fn, 30);
    const drop = globalThis.cancelIdleCallback || clearTimeout;
    function thumbKey(c) {
      return JSON.stringify([c, !CHARTS[c]?.geo || eng.geoReady(), S.data ? [S.data.length, S.data.slice(0, 300), S.map, S.prep] : 0, colorsNow(), getLang(), patternState.shapesAllowed]);
    }
    function nextThumb() {
      idle = 0;
      const job = queue.shift();
      if (!job || mounted !== me) return;
      if (job.c.isConnected) {
        const def = CHARTS[job.chart];
        const own = !!S.data;
        const why = eng.thumb(job.c, job.more ? { ...job.more, later: true } : { later: true, chart: job.chart, opts: {}, fill: 'auto', cell: 34, space: null, ...FINISH_ZERO, ...(own ? {} : { table: demo(FUN[job.chart]), map: { name: -1, group: -1, vals: [] } }) });
        // a placa ainda monta o desenho desta: volta pro fim da fila
        if (why === 'wait' && (job.tries = (job.tries || 0) + 1) < 200) {
          queue.push(job);
          idle = queue.length > 1 ? later(nextThumb) : 0;
          if (!idle) setTimeout(() => (idle ||= later(nextThumb)), 60);
          return;
        }
        if (why && why !== 'geo' && own && !job.more) eng.thumb(job.c, { chart: job.chart, opts: {}, fill: 'auto', cell: 34, space: null, ...FINISH_ZERO, table: demo(FUN[job.chart]), map: { name: -1, group: -1, vals: [] } });
        job.b.classList.toggle('is-off', !!why);
        job.b.title = why ? tl('no_' + why) : '';
        // o mapa ainda está chegando: tenta de novo quando ele chegar
        if (why === 'geo') (job.b.classList.remove('is-off'), (job.b.title = ''), waiting.push(job));
        else thumbs.set(job.key, { why, c: job.c });
        if (thumbs.size > 130) thumbs.delete(thumbs.keys().next().value);
      }
      if (queue.length) idle = later(nextThumb);
    }
    // a mesma miniatura pode estar na busca e no grupo: a segunda é cópia
    function thumbOf(had) {
      if (!had) return make('canvas');
      if (!had.c.isConnected && !had.c.parentNode) return had.c;
      const c = make('canvas');
      [c.width, c.height] = [had.c.width, had.c.height];
      c.getContext('2d').drawImage(had.c, 0, 0);
      return c;
    }
    const board = createBoard({
      S, tl, pick, make, history, chartName, update: () => (update(), mark()), rebuild: () => buildSidebar(), colors: () => { const c = colorsNow()[1]; return c.map((x) => x.color ?? x).filter((x) => typeof x === 'string'); },
      canvas: () => canvas, ground: () => colorsNow()[0], boxes: () => eng.boxes(), scale: () => eng.board(), mark: () => mark(),
      names: () => { const f = frameNames(); return { rows: f.names, cols: f.cols }; },
      chartTiles: (go) => FAMILIES.filter(([f]) => f !== 'hud').map(([fam, list]) => {
        const box = make('div', 'da-family' + (open.boardFam === fam ? ' is-open' : ''));
        const head = make('button', 'da-fold-head', make('span', '', tl('f_' + fam)));
        head.setAttribute('aria-expanded', String(open.boardFam === fam));
        head.addEventListener('click', () => ((open.boardFam = open.boardFam === fam ? '' : fam), buildSidebar()));
        box.append(head);
        if (open.boardFam === fam) { const grid = make('div', 'da-tiles'); for (const id of list) if (!CHARTS[id].own3) grid.append(chartTile(id, go)); box.append(grid); }
        return box;
      }),
    });
    /** Os nomes das linhas e das colunas que a peça lê, como aparecem na arte. */
    function frameNames() {
      const f = eng.names?.();
      return f || { names: [], cols: [] };
    }
    function chartTile(id, go = null) {
      const b = make('button', 'da-tile' + (S.chart === id && !go ? ' is-on' : ''));
      b.dataset.chart = id;
      if (!go) b.setAttribute('aria-pressed', String(S.chart === id));
      const key = thumbKey(id);
      const had = thumbs.get(key);
      const c = thumbOf(had);
      if (had) (b.classList.toggle('is-off', !!had.why), (b.title = had.why ? tl('no_' + had.why) : ''));
      else {
        c.width = 240;
        c.height = 148;
        queue.push({ c, b, chart: id, key });
      }
      b.append(c, make('span', '', chartName(id)));
      b.addEventListener('click', () => (go ? go(id) : pickChart(id)));
      return b;
    }
    /** Digitar acha qualquer gráfico ou visual pronto, sem abrir grupo por grupo. */
    function findChart(rest) {
      const field = make('input', 'da-find');
      Object.assign(field, { type: 'search', placeholder: tl('findChart'), value: open.find || '', spellcheck: false, autocomplete: 'off' });
      field.setAttribute('aria-label', tl('findChart'));
      const found = make('div', 'da-found');
      const paint = () => {
        const q = plainText(open.find || '').split(/\s+/).filter(Boolean);
        for (const el of rest) el.classList.toggle('is-gone', q.length > 0);
        found.replaceChildren();
        if (!q.length) return;
        const fits = (text) => q.every((w) => plainText(text).includes(w));
        const charts = FAMILIES.flatMap(([fam, ids]) => ids.filter((id) => fits(`${id} ${chartName(id)} ${tl('f_' + fam)} ${CHART_WORDS[id] || ''}`)));
        // o nome igual ao que foi escrito vem primeiro, depois os que começam com ele
        const typed = q.join(' ');
        const rank = (id) => ((n) => (n === typed || id === typed ? 0 : n.startsWith(typed) ? 1 : n.includes(typed) ? 2 : 3))(plainText(chartName(id)));
        charts.sort((a, b) => rank(a) - rank(b));
        const looks = LOOK_GROUPS.flatMap(([, ids]) => ids).filter((id) => fits(VISUALS.find(([x]) => x === id).slice(0, 3).join(' ')));
        if (charts.length) found.append(make('span', 'control-label', tl('pk_charts')), make('div', 'da-tiles', ...charts.map((id) => chartTile(id))));
        if (looks.length) found.append(make('span', 'control-label', tl('pk_looks')), looksGrid(looks));
        if (!charts.length && !looks.length) found.append(hint(tl('findNone')));
      };
      field.addEventListener('input', () => ((open.find = field.value), (queue = queue.filter((j) => !found.contains(j.c))), paint(), startThumbs()));
      field.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !field.value) return;
        e.stopPropagation();
        field.value = '';
        field.dispatchEvent(new Event('input'));
      });
      paint();
      return [field, found];
    }
    function chartEls() {
      return FAMILIES.map(([fam, list]) => {
        const box = make('div', 'da-family' + (open.family === fam ? ' is-open' : ''));
        const head = make('button', 'da-fold-head', make('span', '', tl('f_' + fam)), make('span', 'da-fold-now', list.includes(S.chart) ? chartName(S.chart) : ''));
        head.setAttribute('aria-expanded', String(open.family === fam));
        head.addEventListener('click', () => ((open.family = open.family === fam ? '' : fam), buildSidebar()));
        box.append(head);
        if (open.family !== fam) return box;
        const grid = make('div', 'da-tiles');
        for (const id of list) grid.append(chartTile(id));
        box.append(grid);
        return box;
      });
    }
    /** O único lugar de escolher: visual pronto, só o gráfico, ou um que a pessoa salvou. */
    function modelSection() {
      queue = [];
      const which = tabs(tl('pickT'), open.pick, ['looks', 'charts', 'mine'].map((v) => ({ value: v, label: tl('pk_' + v) })), (v) => ((open.pick = v), (open.find = ''), buildSidebar()));
      which.querySelector('.control-label')?.classList.add('visually-hidden');
      const els = { looks: lookEls, charts: chartEls, mine: mineEls }[open.pick]();
      return createSection(tl('modelT'), [which, ...(open.pick === 'looks' ? [paletteSwitch()] : []), ...(open.pick === 'mine' ? [] : findChart(els)), hint(tl('pt_' + open.pick + (open.pick === 'looks' && looksMine ? '_mine' : ''))), ...els], { id: 'da-model' });
    }
    function mineEls() {
      const save = mine.saveButton(true).el;
      save.classList.add('control-button-primary');
      const els = [save];
      const grid = make('div', 'da-tiles');
      mine.options().forEach(({ value, label }) => {
        const b = make('button', 'da-tile' + (mine.value === value ? ' is-on' : ''));
        b.setAttribute('aria-pressed', String(mine.value === value));
        const snap = mine.snap(value);
        const key = 'mine' + JSON.stringify([label, snap]).slice(0, 4000);
        const had = thumbs.get(key);
        const c = thumbOf(had);
        if (!had) {
          c.width = 240;
          c.height = 170;
          const d = D.tidy(snap.d, cleanFont);
          const table = d.data ? openTable(d.data) : demo(d.sample);
          queue.push({ c, b, key, chart: d.chart, more: { ...d, table, background: snap.p?.background || '#0a0a0a', colors: (snap.p?.colors || []).map((x) => x.color), dressed: true } });
        }
        b.append(c, make('span', '', label));
        b.addEventListener('click', () => mine.apply(value));
        grid.append(b);
      });
      if (grid.children.length) els.push(grid);
      if (mine.value) els.push(make('div', 'st-presets', mine.nameField(), mine.deleteButton().el));
      return els;
    }
    const startThumbs = () => (drop(idle), (idle = queue.length ? later(nextThumb) : 0));
    function pickChart(id) {
      if (id === S.chart) return eng.replay();
      history.record();
      const worn = S.look;
      S.chart = id;
      S.look = '';
      // o que a pessoa escreveu e a cor de cada item seguem; o lugar e o tamanho eram do outro gráfico
      const heads = ['title', 'sub', 'source'];
      const kept = ({ t, c, f, w, g }) => Object.fromEntries(Object.entries({ t, c, f, w, g }).filter(([, v]) => v != null));
      S.edits = Object.fromEntries(Object.entries(S.edits).map(([k, e]) => [k, heads.includes(k) ? e : kept(e)]).filter(([, e]) => Object.keys(e).length));
      if (!S.data && (S.auto || tryChart(id))) {
        S.edits = Object.fromEntries(Object.entries(S.edits).filter(([k]) => heads.includes(k)));
        S.sample = FUN[id];
        S.map = { name: -1, group: -1, vals: [] };
        if (S.title == null) S.prep = D.fresh().prep;
      }
      pickText(null);
      buildSidebar();
      update();
      eng.replay();
      // o acabamento do modelo anterior fica: dá pra tirar ali mesmo
      if (worn && finishOn(S)) showToast(tl('fxStay'), { actions: [[tl('fxDrop'), (e) => { e.target.closest('.toast')?.remove(); history.record(); Object.assign(S, FINISH_ZERO); buildSidebar(); update(); }]], duration: 7000 });
    }

    const isArt = () => !!CHARTS[S.chart]?.art;
    const uses = (k) => CHARTS[S.chart]?.use.includes(k);
    const usesGlyphs = () => uses('glyphs') || S.chart === 'quilt';
    /** Os ajustes que não mudam nada neste gráfico, com estes dados. Ficam fora do painel. */
    const WORDY = ['values', 'axis', 'legend', 'short', 'icons'];
    const partsMemo = new Map();
    /** Do que o gráfico é feito agora: peças, linhas, símbolos. Decide quais ajustes finos aparecem. */
    function parts() {
      const key = JSON.stringify([thumbKey(S.chart), ...['plan', 'levels', 'bins', 'trend', 'glyphs'].map(opt)]);
      if (!partsMemo.has(key)) {
        if (partsMemo.size > 60) partsMemo.clear();
        const q = optionsNow();
        const ink = inks(q.background, q.colors);
        partsMemo.set(key, q.table ? partsNow({ ...q, n: ink.list.length, ramp: ink.ramp, colors: ink.list }) : {});
      }
      return partsMemo.get(key);
    }
    const idleMemo = new Map();
    function idleNow() {
      // o pôster junta várias peças e usa quase tudo: conferir de novo só atrasaria
      if (CHARTS[S.chart].idle) return new Set(CHARTS[S.chart].idle);
      const own = CHARTS[S.chart].lit ? [] : CHARTS[S.chart].use.filter((k) => D.OPTS[k] && !['goal', 'ground', 'round', 'photo'].includes(k));
      // só o que pode ligar ou desligar outro ajuste entra na chave
      const key = JSON.stringify([thumbKey(S.chart), ...['tones', 'colorBy', 'glyphs', 'climb', 'plan', 'sort', 'log', 'smooth', 'icons', 'iconC', 'values', 'axis', 'legend', 'short'].map(opt), S.tags, opt('own')?.length, opt('levels') > 0, S.chart === 'squeeze' && opt('density') > 0]);
      if (!idleMemo.has(key)) {
        if (idleMemo.size > 60) idleMemo.clear();
        const q = optionsNow();
        const ink = tuneInk(inks(q.background, q.colors), q.opts);
        idleMemo.set(key, q.table ? idleOf({ ...q, n: ink.list.length, ramp: ink.ramp, colors: ink.list }, [...new Set([...LOOK, ...own, ...(CHARTS[S.chart].lit ? ['values', 'short'] : WORDY)])]) : new Set());
      }
      return idleMemo.get(key);
    }
    const alive = (k) => !idleNow().has(k);
    /** Este ajuste fino mexe em alguma coisa agora? */
    const movesMemo = new Map();
    const moves = (k, v) => {
      const key = [k, thumbKey(S.chart)].join();
      if (!movesMemo.has(key)) {
        let yes = true;
        try {
          const q = optionsNow();
          if (q.table) yes = eng.sign(q, { [k]: 0 }) !== eng.sign(q, { [k]: v });
        } catch {
          // sem conta, o ajuste fica
        }
        movesMemo.set(key, yes);
      }
      return movesMemo.get(key);
    };
    /** Por qual cor da paleta começar: clica nela. */
    function firstColor() {
      const list = [...new Set(colorsNow()[1].map((c) => (typeof c === 'string' ? c : c.color)))];
      const row = make('div', 'da-bar-colors');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', tl('colorShift'));
      list.slice(0, 8).forEach((color, i) => {
        const on = opt('colorShift') % list.length === i;
        const b = make('button', 'da-dot' + (on ? ' is-on' : ''));
        b.style.background = color;
        b.setAttribute('aria-label', `${tl('colorShift')} ${color}`);
        b.setAttribute('aria-pressed', String(on));
        b.addEventListener('click', () => (history.record(), set('colorShift', i), buildSidebar()));
        row.append(b);
      });
      return make('div', 'control', make('span', 'control-label', tl('colorShift')), row);
    }
    /** Tudo de cor num lugar: a paleta, a ordem dela e como o valor vira cor. */
    function colorSection() {
      const els = [];
      if (themes) {
        const theme = createPatternTheme({ themes, onChange: () => (buildSidebar(), update()) });
        cleanTheme = theme.destroy;
        els.push(theme.el);
      }
      els.push(...createPatternColors({ onChange: update, onRebuild: buildSidebar }));
      const add = (k, make1, to = els) => alive(k) && to.push(make1());
      const many = new Set(colorsNow()[1].map((c) => (typeof c === 'string' ? c : c.color))).size;
      // tudo de uma cor só: a quantidade não mudaria nada
      const single = !isArt() && ['flat', 'fade'].includes(fillKind()) && parts().inks === 1 && !parts().native;
      if (many > 1) els.push(firstColor(), ...(single ? [] : [whole('colorN', tl('colorN'), (v) => (v ? String(v) : String(many)), { rule: [1, many, 1], get: () => opt('colorN') || many, put: (v) => set('colorN', v === many ? 0 : v), def: many, soft: true })]));
      add('colorBy', () => choose('colorBy', tl('colorBy'), D.OPTS.colorBy.map((v) => ({ value: v, label: tl('k_' + v) })), true));
      add('tones', () => tabs(tl('tones'), opt('tones'), ['steps', 'blend', 'wash'].map((v) => ({ value: v, label: tl(v) })), (v) => (history.record(), set('tones', v), buildSidebar())));
      const fine = [];
      add('contrast', () => slide('contrast', tl('contrast'), { soft: true }), fine);
      add('colorCurve', () => slide('colorCurve', tl('colorCurve'), { soft: true }), fine);
      if (alive('from') || alive('to')) fine.push(range(tl('colorSpan'), 'from', 'to', { names: [tl('from'), tl('to')] }));
      add('flip', () => flip('flip', tl('flip')), fine);
      if (isArt()) add('even', () => flip('even', tl('even')), fine);
      if (usesGlyphs()) add('colorBy2', () => choose('colorBy2', tl('colorBy2'), byList()), fine);
      if (fine.length) els.push(fold('byval', tl('look'), () => fine));
      els.push(fold('back', tl('back2'), () => [
        sampleTiles('back', tl('back2'), D.OPTS.back.map((v) => ({ value: v, label: tl('b_' + v) })), { more: (v) => ({ opts: { back: v, backSize: 0.8 } }) }),
        ...(opt('back') !== 'none' ? [slide('backSize', tl('backSize'), { soft: true })] : []),
      ], tl('b_' + opt('back'))));
      return createSection(t('colorsSection'), els, { id: 'colors' });
    }
    const own = (k, v) => ((S[k] = v), update());
    // só linha não tem área pra receber textura
    const isTextured = () => (!isArt() || !!CHARTS[S.chart].fills) && (S.space.on || !['line', 'slope', 'rank', 'arcs', 'chord'].includes(S.chart));
    const inCells = () => ['heat', 'calendar', 'tiles', 'map', 'mesh'].includes(S.chart);
    const hasForms = () => inCells() || ['picto', 'waffle', 'letters'].includes(S.chart);
    const canIcon = () => { const p = parts(); return !p.native && (p.body || p.line || p.hits > 0) && alive('icons'); };
    const iconsOn = () => opt('icons') !== 'none' && canIcon();
    const hasIcons = () => !!parts().native || iconsOn() || hasForms();
    // a pergunta é "mais ou menos": pra direita sempre entra mais
    // e as pontas são as do gráfico: em 0 é o mínimo que ele faz, em 100 o máximo
    const cellSlider = (icons = false) => {
      const span = reachNow('cell') || [0, 1];
      const [a, b] = span;
      const label = tl(icons ? 'iconMany' : 'cellMany');
      if (span.stops) {
        const all = span.stops;
        const near = all.reduce((best, v, i) => (Math.abs(Math.log(v / S.cell)) < Math.abs(Math.log(all[best] / S.cell)) ? i : best), 0);
        return createSlider({ label, min: 1, max: all.length, step: 1, value: near + 1, onChange: (v) => own('cell', all[v - 1]) }).el;
      }
      const at = Math.log(90 / S.cell) / Math.log(22.5);
      return createSlider({ label, min: 0, max: 100, step: 1, value: Math.round((100 * (at - a)) / (b - a)), formatValue: (v) => `${v}%`, onChange: (v) => own('cell', Math.max(4, +(90 / 22.5 ** (a + ((b - a) * v) / 100)).toFixed(1))) }).el;
    };
    /** Quantos ganham ícone: até onde ainda cabe mais um. */
    const iconTopSlider = () => {
      const most = Math.max(2, Math.round(reachNow('iconTop')?.[1] || D.OPTS.iconTop[1]));
      return whole('iconTop', tl('iconTop'), String, { soft: most > 40, rule: [1, most, 1], get: () => Math.min(opt('iconTop'), most) });
    };
    /** Quantos entram: até onde a tabela tem. */
    const topSlider = () => {
      const most = Math.round(reachNow('top')?.[1] || 0);
      return most > 1 ? [whole('top', tl('top'), (v) => (v ? String(v) : tl('all')), { rule: [0, most, 1], get: () => Math.min(opt('top'), most) })] : [];
    };
    const formsGrid = () => createShapeToggleGrid({ label: t('shapesSection'), shapes: { ...SHAPES, ...buildCustomShapeDefs(patternState.customShapes) }, value: patternState.shapesAllowed, onChange: (v) => {
      patternState.shapesAllowed = v;
      patternState.shapesByHand = true;
      // escolheu na mão: daqui em diante só entram as escolhidas, sem as do conjunto misturado
      if (opt('glyphs') === 'mix' && (parts().native || iconsOn())) set('glyphs', 'kata');
      buildSidebarSoon();
      update();
    } }).el;
    /** O que preenche as peças: material, degradê ou foto. */
    function fillFold() {
      if (!isTextured()) return '';
      const els = [sampleTiles('fill', tl('fill'), D.FILLS.map((v) => ({ value: v, label: tl(v) })), { now: S.fill, more: swatch, go: (v) => own('fill', v) })];
      const shaped = S.fill === 'shapes' || S.fill === 'mixed';
      if (shaped) els.push(createToggleSwitch({ label: tl('ground'), value: S.ground, onChange: (v) => ((S.opts.ground = v), own('ground', v)) }).el);
      els.push(...matterControls());
      if (shaped && !formsShown()) els.push(formsGrid());
      if (fillKind() === 'figs') els.push(...figureEls().slice(0, -3));
      return fold('fill', tl('texture'), () => els, tl(S.fill));
    }

    const fillKind = () => (S.fill === 'auto' ? CHARTS[S.chart].fill || (isArt() ? 'flat' : 'riot') : S.fill);
    /** O que só vale pra alguns preenchimentos: degradê e foto. */
    function matterControls() {
      const kind = fillKind();
      const els = [];
      if (kind === 'fade' || kind === 'riot') els.push(choose('fadeTo', tl('fadeTo'), D.OPTS.fadeTo.map((v) => ({ value: v, label: tl('t_' + v) }))), slide('fadeAt', tl('fadeAt')));
      if (kind === 'fade') els.push(turnOf('fadeTurn', tl('fadeTurn')));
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
    function lightFold() {
      const els = CHARTS[S.chart].lit ? setRows().filter(([k]) => LIGHTS.has(k)).map(([, go]) => go()) : [flip('adds', tl('adds'))];
      return els.length ? fold('e-light', tl('lightT'), () => els) : '';
    }

    // visuais prontos: a miniatura já sai com os dados da pessoa
    function paletteSwitch() {
      return createToggleSwitch({
        label: tl('looksMine'), value: looksMine,
        onChange: (v) => {
          looksMine = v;
          try {
            v ? localStorage.removeItem(LOOKS_KEY) : localStorage.setItem(LOOKS_KEY, '1');
          } catch {
            // sem armazenamento: vale só nesta visita
          }
          buildSidebar();
        },
      }).el;
    }
    function lookEls() {
      const now = open.looks ?? (groupOfLook(S.look) || LOOK_GROUPS[0][0]);
      return LOOK_GROUPS.map(([group, ids]) => {
        const isOpen = now === group;
        const box = make('div', 'da-family' + (isOpen ? ' is-open' : ''));
        const worn = VISUALS.find(([id]) => id === S.look && ids.includes(id));
        const head = make('button', 'da-fold-head', make('span', '', tl('lk_' + group)), make('span', 'da-fold-now', worn ? pick([worn[1], worn[2]]) : ''));
        head.setAttribute('aria-expanded', String(isOpen));
        head.addEventListener('click', () => ((open.looks = isOpen ? '' : group), buildSidebar()));
        box.append(head);
        if (isOpen) box.append(looksGrid(ids));
        return box;
      });
    }
    function looksGrid(ids) {
      const grid = make('div', 'da-tiles da-looks');
      for (const [id, pt, en, v] of ids.map((k) => VISUALS.find(([x]) => x === k))) {
        const b = make('button', 'da-tile' + (S.look === id ? ' is-on' : ''));
        b.setAttribute('aria-pressed', String(S.look === id));
        const sample = FUN_LOOK[id];
        const [bg, colors] = looksMine ? colorsNow() : themeColors(v.theme);
        const key = 'visual' + JSON.stringify([id, bg, colors, S.data ? [S.data.length, S.data.slice(0, 300), S.map, S.prep] : 0, getLang()]);
        const had = thumbs.get(key);
        const c = thumbOf(had);
        if (!had) {
          c.width = 240;
          c.height = 170;
          const worn = wear(D.fresh(), id);
          queue.push({ c, b, key, more: { ...worn, background: bg, colors, opts: worn.opts, dressed: true, ...(S.data ? {} : { table: demo(sample), map: { name: -1, group: -1, vals: [], ...CHARTS[v.chart].map } }) } });
        } else b.classList.toggle('is-off', !!had.why), (b.title = had.why ? tl('no_' + had.why) : '');
        b.append(c, make('span', '', pick([pt, en])));
        b.addEventListener('click', () => useLook(id));
        grid.append(b);
      }
      return grid;
    }
    function useLook(id) {
      const v = VISUALS.find(([x]) => x === id)?.[3];
      if (!v) return;
      const sample = FUN_LOOK[id];
      {
        {
          history.record();
          mine.clear();
          if (!S.data && S.title == null) Object.assign(S, { sample, auto: true, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep });
          wear(S, id);
          S.edits = {};
          if (!looksMine && themes?.[v.theme]) applyTheme(v.theme, themes);
          open.family = familyOf(S.chart);
          pickText(null);
          (buildSidebar(), update(), eng.replay());
          history.record();
        }
      }
    }

    function symbolIcon(kind) {
      const c = make('canvas');
      c.width = c.height = 56;
      const fg = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#f4efe4';
      try {
        draw(c.getContext('2d'), { marks: [{ k: 'glyph', mine: true, alone: true, x: 6, y: 6, w: 44, h: 44, kind, c: 0, g: null, size: 1, digit: 8, o: 0, tip: null }], W: 56, H: 56, ink: { ...inks('#0a0a0a', [fg]), bg: '#0a0a0a' }, u: 1, fill: 'flat', cell: 10, shapes: patternState.shapesAllowed, ground: false, round: 0, grow: null, beat: null, font: FONT, clear: true, cells: 'full', measure: () => 0, scale: 1 });
      } catch (err) {
        console.warn('símbolo', kind, err);
      }
      return c;
    }
    let slot = 0;
    const formOf = (k) => (k.startsWith('k:') ? k.slice(2) : D.TWIN[k] || 's:' + k);
    const symbolName = (k) => (k.startsWith('k:') || SHAPES[k] || D.TWIN[k] ? t('shape_' + (k.startsWith('k:') ? k.slice(2) : D.TWIN[k] || k)) : tl('g_' + k));
    /** Os ícones em uso, na mesma grade das outras abas: clica pra usar, clica pra tirar. */
    function iconGrid() {
      const now = rungsOf(opt('glyphs')).filter((k) => D.SYMBOLS.includes(k)).slice(0, D.MAX_RUNGS);
      const keep = now.length ? now : ['disc'];
      let own = keep;
      return createShapeToggleGrid({
        label: tl('pick'),
        shapes: Object.fromEntries(D.SYMBOLS.map((k) => [k, {}])),
        value: keep,
        art: symbolIcon,
        names: symbolName,
        formOf,
        onChange: (list) => {
          // na ordem em que já estavam; o novo entra no fim, no maior valor
          const next = [...own.filter((k) => list.includes(k)), ...list.filter((k) => !own.includes(k))].slice(0, D.MAX_RUNGS);
          const same = next.join() === own.join();
          own = next;
          if (same) return update(); // só mexeu na forma
          history.record();
          const fresh = opt('glyphs') !== 'own';
          S.opts.own = next;
          S.opts.climb = 'all';
          set('glyphs', 'own');
          if (fresh || next.length < 3) buildSidebarSoon();
        },
      }).el;
    }
    /** As figuras da peça, na mesma grade: quais entram, quanto cada uma aparece, tamanho e giro. */
    function figureEls() {
      const all = [...FIGS, ...patternState.customShapes.map((c) => 'k:' + c.key)];
      const nameOf = (k) => (k.startsWith('k:custom:') ? t('customShapeLabel') : k.startsWith('k:') ? t('shape_' + k.slice(2)) : valueName('figure', k));
      const usual = figUsual(S.chart);
      const now = (figList(S.opts) || usual).filter((k) => all.includes(k));
      const put = (list) => {
        history.record();
        delete S.opts.figure;
        // todas as figuras da peça é o de fábrica
        list.length === usual.length && usual.every((k) => list.includes(k)) ? delete S.opts.figs : (S.opts.figs = list);
      };
      const grid = createShapeToggleGrid({
        label: tl('figPick'), shapes: Object.fromEntries(all.map((k) => [k, {}])), value: now.length ? now : usual, art: figIcon, names: nameOf, formOf: figForm, how: [tl('figOne'), tl('figMany')],
        onChange: (list) => {
          const was = figList(S.opts) || usual;
          if (list.length !== was.length || !list.every((k) => was.includes(k))) put(list);
          update();
        },
        onRemoveCustom: (k) => {
          history.record();
          patternState.customShapes = patternState.customShapes.filter((c) => 'k:' + c.key !== k);
          if (S.opts.figs) S.opts.figs = S.opts.figs.filter((q) => q !== k);
          if (!S.opts.figs?.length) delete S.opts.figs;
          (buildSidebar(), update());
        },
      }).el;
      const by = (k, pre) => D.OPTS[k].map((v) => ({ value: v, label: tl(pre + v) }));
      return [
        grid,
        ...(now.length < 2 ? [createButton({ label: tl('figAll'), onClick: () => (put([...FIGURES]), buildSidebar(), update()) }).el] : []),
        ...createShapeUpload((entry) => {
          history.record();
          const key = `custom:${patternState.customShapeCounter++}`;
          patternState.customShapes = [...patternState.customShapes, { key, ...entry }];
          delete S.opts.figure;
          // o primeiro entra sozinho; os outros somam
          S.opts.figs = [...(S.opts.figs || []).filter((k) => k.startsWith('k:custom:')), 'k:' + key];
          (buildSidebar(), update());
        }, (err) => (console.error(err), showToast(t('shapeLoadErrorToast'), { kind: 'error' }))),
        tabs(tl('figBy'), opt('figBy') || 'luck', by('figBy', 'fb_'), (v) => (history.record(), set('figBy', v), buildSidebar())),
        tabs(tl('figTurn'), opt('figTurn') || 'fixed', by('figTurn', 'ft_'), (v) => (history.record(), set('figTurn', v))),
        slide('figSize', tl('figSize')),
      ];
    }
    /** O desenho de uma figura, com os ajustes dela. */
    function figIcon(kind) {
      const c = Object.assign(make('canvas'), { width: 56, height: 56 });
      const fg = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#f4efe4';
      try {
        draw(c.getContext('2d'), { marks: [{ k: 'fig', kind, x: 5, y: 5, w: 46, h: 46, v: 0.55, t: 0, c: 0, c2: 'bg', g: null, o: 0, tip: null }], W: 56, H: 56, ink: { ...inks('#0a0a0a', [fg]), bg: '#0a0a0a' }, u: 1, fill: 'flat', cell: 8, shapes: ['disc'], grow: null, beat: null, clear: true, cells: 'scale', measure: () => 0, scale: 1, only: '', look: DEFAULTS });
        // o furo é furo: marcado, o ícone fica preto e o vazado precisa continuar aparecendo
        const g = c.getContext('2d');
        const d = g.getImageData(0, 0, 56, 56);
        for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = (d.data[i + 3] * Math.max(0, d.data[i + 1] - 10)) / 234;
        g.putImageData(d, 0, 0);
      } catch (err) {
        console.warn('ícone', kind, err);
      }
      return c;
    }
    /** A ordem deles, do menor pro maior valor. */
    function orderRow() {
      const own = S.opts.own || [];
      if (opt('glyphs') !== 'own' || own.length < 2) return '';
      slot = Math.min(slot, own.length - 1);
      const row = make('div', 'da-ladder');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', tl('ladder'));
      own.forEach((k, i) => {
        const b = make('button', 'da-rung' + (i === slot ? ' is-on' : ''), symbolIcon(k));
        b.setAttribute('aria-label', `${symbolName(k)}, ${i + 1}`);
        b.setAttribute('aria-pressed', String(i === slot));
        b.addEventListener('click', () => ((slot = i), buildSidebar()));
        row.append(b);
      });
      const act = (d, text, label) => {
        const b = make('button', 'da-act', text);
        b.title = label;
        b.setAttribute('aria-label', label);
        b.disabled = !own[slot + d];
        b.addEventListener('click', () => {
          const list = [...own];
          [list[slot], list[slot + d]] = [list[slot + d], list[slot]];
          slot += d;
          history.record();
          S.opts.own = list;
          (buildSidebar(), update());
        });
        return b;
      };
      return make('div', 'control', make('div', 'da-filter-top', make('span', 'control-label', tl('ladder')), make('div', 'da-acts', act(-1, '‹', tl('left')), act(1, '›', tl('right')))), row);
    }
    const formsShown = () => hasForms() || ((parts().native || iconsOn()) && ['kata', 'mix'].includes(opt('glyphs')) && alive('glyphs'));
    /** Os símbolos de um conjunto, como a pessoa os escolheria um por um. */
    const rungsOf = (set) => {
      if (set === 'own') return S.opts.own?.length ? S.opts.own : ['bit', 'disc', 'k:asterisk', 'k:burst', 'full'];
      const forms = patternState.shapesAllowed?.length ? patternState.shapesAllowed : ['circle'];
      if (set === 'kata' || set === 'mix') return [0, 1, 2, 3].map((i) => 'k:' + forms[i % forms.length]);
      return set === 'digits' ? ['digit'] : GLYPH_SETS[set];
    };
    /** Conjuntos prontos: marcam os ícones na grade de uma vez. */
    const setPick = () =>
      createIconSelect({
        label: tl('glyphs'),
        value: opt('glyphs'),
        options: D.SETS.filter((v) => v !== 'own' || opt('glyphs') === 'own').map((v) => ({
          value: v,
          label: tl(v === 'own' ? 'ownSet' : v),
          renderIcon: () => make('span', 'da-set-row', ...(v === 'mix' ? ['disc', 'nest', 'plus', 'star3'] : rungsOf(v).slice(0, 4)).map((k) => symbolIcon(k))),
        })),
        onChange: (v) => (history.record(), set('glyphs', v), buildSidebarSoon()),
      }).el;
    function symbolSection() {
      const p = parts();
      if (!p.native && !canIcon() && !hasForms()) return '';
      const els = [];
      const swaps = (p.body || p.line) && !p.shade && !CHARTS[S.chart].lit;
      // o desenho do ponto da própria peça vem antes de qualquer ícone
      els.push(...setRows().filter(([k]) => ofIcon(k)).map(([, go]) => go()));
      // uma chave só: liga e as peças viram ícones (ou ganham um, nas peças de luz)
      if (!p.native && canIcon() && (!hasForms() || opt('icons') !== 'none')) els.push(createToggleSwitch({ label: tl(swaps ? 'useIcons' : 'addIcons'), value: opt('icons') !== 'none', onChange: (v) => {
        history.record();
        // tamanho, giro e opacidade dos ícones saem junto: sem ícone, entortavam as barras
        const keys = ['sizeLo', 'sizeHi', 'sizeBy', 'sizeCurve', 'turnLo', 'turnHi', 'turnBy', 'turnCurve', 'turnSnap', 'seeLo', 'seeHi', 'seeBy', 'seeCurve'];
        if (!v) for (const k of ((open.iconSet = {}), keys)) if (k in S.opts) ((open.iconSet[k] = S.opts[k]), delete S.opts[k]);
        if (v && open.iconSet) (Object.assign(S.opts, open.iconSet), (open.iconSet = null));
        set('icons', v ? (swaps ? 'swap' : 'over') : 'none');
        buildSidebar();
      } }).el);
      const on = p.native || iconsOn();
      if ((on && opt('icons') !== 'over') || S.chart === 'picto') els.push(hint(tl(matchMedia('(pointer: coarse)').matches ? 'oneIconTouch' : 'oneIcon')));
      if (on && (iconsOn() || alive('glyphs'))) {
        els.push(setPick());
        if (!formsShown()) els.push(iconGrid());
      }
      if (formsShown()) els.push(formsGrid());
      if (on || formsShown()) els.push(...createShapeUpload((entry) => {
        history.record();
        const key = `custom:${patternState.customShapeCounter++}`;
        patternState.customShapes = [...patternState.customShapes, { key, ...entry }];
        // só o desenho dela: somado aos outros ele se perdia no meio
        patternState.shapesAllowed = [key];
        patternState.shapesByHand = true;
        if (on) set('glyphs', 'kata');
        buildSidebar();
        update();
      }, (err) => (console.error(err), showToast(t('shapeLoadErrorToast'), { kind: 'error' }))));
      if (inCells()) els.push(tabs(tl('cells'), S.cells, ['scale', 'full', 'tile'].map((v) => ({ value: v, label: tl(v) })), (v) => own('cells', v)));
      if (S.chart === 'letters') els.push(createToggleSwitch({ label: tl('ground'), value: S.ground, onChange: (v) => ((S.opts.ground = v), own('ground', v)) }).el);
      const amount = [];
      if (S.chart !== 'picto' && hasIcons() && (alive('cell') || iconsOn())) amount.push(cellSlider(true));
      if (iconsOn()) {
        if (opt('icons') === 'over' || CHARTS[S.chart].lit) amount.unshift(iconTopSlider());
        amount.push(slide('iconSize', tl('iconSize'), { soft: true }));
        if (opt('icons') === 'over' || CHARTS[S.chart].lit) amount.push(choose('iconC', tl('iconC'), D.OPTS.iconC.map((v) => ({ value: v, label: tl('iC_' + v) }))));
        if (swaps && p.hits) amount.push(tabs(tl('iconsWhere'), opt('icons'), ['swap', 'over'].map((v) => ({ value: v, label: tl('ic_' + v) })), (v) => (history.record(), set('icons', v), buildSidebar())));
      }
      // quantos e de que tamanho: logo depois da chave, antes da lista de ícones
      const at = els.findIndex((e) => e.classList.contains('control-icon-select'));
      els.splice(at < 0 ? els.length : at, 0, ...amount);
      if (on) {
        const more = [];
        more.push(orderRow());
        if (alive('climb')) more.push(tabs(tl('climb'), opt('climb'), ['color', 'all'].map((v) => ({ value: v, label: tl('climb_' + v) })), (v) => (history.record(), set('climb', v), buildSidebar())));
        if (alive('symbolBy')) more.push(choose('symbolBy', tl('symbolBy'), byList()));
        if (alive('symbolCurve')) more.push(slide('symbolCurve', tl('symbolCurve'), { soft: true }));
        if (alive('steps')) more.push(whole('steps', tl('stepsN')));
        if (alive('order')) more.push(createButton({ label: tl('order'), onClick: () => (history.record(), set('order', (opt('order') + 1) % (D.OPTS.order[1] + 1))) }).el);
        if (alive('warp')) more.push(slide('warp', tl('warp')));
        if (more.filter(Boolean).length) els.push(fold('which', tl('whichIcon'), () => more.filter(Boolean)));
        els.push(...spanFolds());
      }
      return els.length ? createSection(tl('iconsT'), els, { id: 'da-symbols' }) : '';
    }
    /** Tamanho, giro e opacidade, cada um do menor ao maior valor. */
    function spanFolds() {
      const deg = (v) => `${v}°`;
      /** Quem manda e a curva só contam quando as duas pontas são diferentes. */
      const span = (k, more) => {
        const kind = () => (opt(k + 'Lo') === opt(k + 'Hi') ? (opt(k + 'Lo') ? 1 : 0) : 2);
        let was = kind();
        const ends = [range(tl('loHi'), k + 'Lo', k + 'Hi', { ...more, done: () => kind() !== was && ((was = kind()), buildSidebarSoon()) })];
        return kind() === 2 ? [...ends, choose(k + 'By', tl('by'), byList()), slide(k + 'Curve', tl('curve'), { soft: true })] : ends;
      };
      return [
        ['size', () => fold('size', tl('sizeT'), () => span('size', { soft: true }), () => `${Math.round(opt('sizeLo') * 100)}% – ${Math.round(opt('sizeHi') * 100)}%`)],
        ['turn', () => fold('turn', tl('turnT'), () => [...span('turn', { by: 1, unit: '°' }), ...(opt('turnLo') || opt('turnHi') ? [whole('turnSnap', tl('snap'), (v) => (v ? deg(v) : tl('free')))] : [])], () => `${opt('turnLo')}° – ${opt('turnHi')}°`)],
        ['see', () => fold('see', tl('seeT'), () => span('see'), () => `${Math.round(opt('seeLo') * 100)}% – ${Math.round(opt('seeHi') * 100)}%`)],
      ].filter(([k]) => alive(k + 'Lo') || alive(k + 'Hi')).map((x) => x[1]());
    }
    /** Contorno, linhas e desalinho: vale pra toda peça desenhada, não pras de luz. */
    function strokeFolds() {
      const p = parts();
      const swapped = opt('icons') === 'swap' && iconsOn();
      const els = [];
      if (p.body && !swapped) els.push(fold('rim', tl('rimT'), () => [
        whole('rimW', tl('rimW'), (v) => (v ? String(v) : tl('none'))),
        // escolher a cor sem espessura não mostrava nada: a cor já traz o contorno
        createSelect({ label: tl('rimC'), value: opt('rimC'), options: D.OPTS.rimC.map((v) => ({ value: v, label: tl('rc_' + v) })), onChange: (v) => {
          history.record();
          const none = !opt('rimW') && !opt('bare');
          if (none) S.opts.rimW = 4;
          set('rimC', v);
          if (none) buildSidebar();
        } }).el,
        flip('bare', tl('bare')),
      ], opt('bare') ? tl('bare') : opt('rimW') ? String(Math.round(opt('rimW'))) : tl('none')));
      if (p.line && !swapped) els.push(fold('lines', tl('lines'), () => [
        slide('lineW', tl('lineWt'), { soft: true }),
        tabs(tl('lineDash'), opt('lineDash'), D.OPTS.lineDash.map((v) => ({ value: v, label: tl('ld_' + v) })), (v) => (history.record(), set('lineDash', v), buildSidebar())),
        slide('knots', tl('knots'), { show: (v) => (v ? `${v}%` : tl('none')) }),
      ], tl('ld_' + opt('lineDash'))));
      if ((p.body || p.line) && p.many > 3 && S.chart !== 'gelblots' && !swapped && moves('jitter', 2)) els.push(slide('jitter', tl('jitter'), { show: (v) => (v ? `${v}%` : tl('none')) }));
      return els;
    }

    /** A nuvem de pontos com pouca linha vira grupos soltos, vistos de frente. */
    function formNow() {
      if (opt('form') !== 'auto') return opt('form');
      const t = tableNow();
      const r = rolesOf(t, mapAfter());
      return t.rows.length * Math.max(1, r.vals.length) < 400 ? 'groups' : t.cols[r.name]?.type === 'date' || r.vals.length > 6 ? 'disc' : 'flower';
    }
    const isGroups = () => S.chart === 'cosmos' && (opt('form') === 'groups' || (opt('form') === 'auto' && tableNow().rows.length * Math.max(1, rolesOf(tableNow(), mapAfter()).vals.length) < 400));
    const cam = () => cameraOf(S, isGroups() || (S.chart === 'strands' && ['fan', 'river'].includes(opt('strand'))) ? new Set(['spin', 'lean', 'orbit']) : undefined);
    /** As composições da colcha, cada uma mostrada como ela é. */
    function planTiles(last = 3, label = tl('plan')) {
      const grid = make('div', 'da-tiles da-plans');
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', label);
      for (let i = 0; i <= last; i++) {
        const b = make('button', 'da-tile' + (opt('plan') === i ? ' is-on' : ''));
        const key = 'plan' + i + thumbKey(S.chart);
        const c = thumbs.get(key)?.c || make('canvas');
        if (!thumbs.has(key)) {
          c.width = 240;
          c.height = 148;
          queue.push({ c, b, key, chart: S.chart, more: { chart: S.chart, opts: { ...S.opts, plan: i }, fill: 'auto', cell: 34, space: null, ...FINISH_ZERO } });
        }
        b.setAttribute('aria-pressed', String(opt('plan') === i));
        b.append(c, make('span', '', String(i + 1)));
        b.addEventListener('click', () => (history.record(), set('plan', i), buildSidebar()));
        grid.append(b);
      }
      return make('div', 'control', make('span', 'control-label', label), grid);
    }
    // a textura de perto: poucos blocos grandes, com as cores da paleta
    const swatch = (v) => ({ chart: 'treemap', fill: v === 'auto' ? CHARTS[S.chart].fill || (isArt() ? 'flat' : 'riot') : v, cell: 46, opts: { top: 4, guard: false, values: false }, table: demo(CHARTS.treemap.sample), map: { name: -1, group: -1, vals: [], ...CHARTS.treemap.map } });
    /** Escolher um desenho é olhar pra ele: cada opção é o próprio gráfico com ela. */
    function sampleTiles(k, label, list, { now = opt(k), more = (v) => ({ opts: { [k]: v } }), go = (v) => set(k, v), rebuild = true } = {}) {
      const grid = make('div', 'da-tiles da-samples');
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', label);
      for (const { value: v, label: name } of list) {
        const b = make('button', 'da-tile' + (now === v ? ' is-on' : ''));
        const key = 'pick' + k + v + (k === 'fill' ? '' : S.fill) + thumbKey(S.chart);
        const c = thumbs.get(key)?.c || make('canvas');
        if (!thumbs.has(key)) {
          c.width = 240;
          c.height = 170;
          queue.push({ c, b, key, chart: S.chart, more: { chart: S.chart, fill: S.fill, cell: 34, space: null, ...FINISH_ZERO, opts: {}, ...more(v) } });
        }
        b.setAttribute('aria-pressed', String(now === v));
        b.append(c, make('span', '', name));
        b.addEventListener('click', () => {
          history.record();
          for (const el of grid.children) (el.classList.toggle('is-on', el === b), el.setAttribute('aria-pressed', String(el === b)));
          go(v);
          if (rebuild) buildSidebar();
        });
        grid.append(b);
      }
      return make('div', 'control', make('span', 'control-label', label), grid);
    }
    /** Os ajustes que este gráfico tem, na ordem dele: [nome, monta]. */
    function setRows() {
      liveLeft = 160;
      const auto0 = (v) => (v ? String(v) : tl('autoN'));
      const list = {
        plan: () => planTiles(),
        perRow: () => whole('perRow', tl('perRow'), auto0),
        gap: () => slide('gap', tl('gap'), { rule: liveRule('gap') }), round: () => createSlider({ label: tl('round1'), min: 0, max: 100, step: 1, value: Math.round(S.round * 100), formatValue: pc, onChange: (v) => ((S.round = v / 100), update()) }).el,
        smooth: () => flip('smooth', tl('smooth')), mirror: () => flip('mirror', tl('mirror')), tidy: () => slide('tidy', tl('tidy')), spin: () => createDial({ label: tl('spin'), min: 0, max: 360, value: opt('spin') || 0, def: 0, onChange: (v) => set('spin', v) }).el, bend: () => slide('bend', tl('bend'), { soft: true }),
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
      const pickLook = (k, label) => () => sampleTiles(k, label, D.OPTS[k].map((v) => ({ value: v, label: valueName(k, v) })));
      const swarm = S.chart === 'cosmos';
      const groups = isGroups();
      Object.assign(list, {
        // a automática já aparece marcada na forma que ela escolheu: repetir o desenho confundia
        form: () => sampleTiles('form', tl('form'), D.OPTS.form.filter((v) => v !== 'auto').map((v) => ({ value: v, label: valueName('form', v) })), { now: formNow() }), dots: pickLook('dots', tl('dotsT')), strand: pickLook('strand', tl('strandT')), figure: () => make('div', 'da-figs', ...figureEls()), figBy: null, figTurn: null, figSize: null, stretch: pickOne('stretch', tl('stretch')), area: pickOne('area', tl('area')), globe: pickLook('globe', tl('globeT')), wall: pickLook('wall', tl('wallT')),
        lean: () => turnOf('lean', tl('lean')), orbit: () => flip('orbit', tl('orbit')), tie: () => flip('tie', tl('tie')), ground: () => flip('ground', tl('ground')),
        loupes: () => whole('loupes', tl('loupes'), (v) => (v ? String(v) : tl('none')), { put: (v) => { const was = !opt('loupes'); set('loupes', v); if (was !== !v) buildSidebarSoon(); } }), folds: () => whole('folds', tl('folds')), bands: () => slide('bands', tl('bands'), { by: 10, show: (v) => String(v / 10) }), rills: () => whole('rills', tl('rills')),
      });
      for (const k of ['density', 'tall', 'zoom', 'sheer', 'trail', 'melt']) list[k] = () => slide(k, tl(k), { soft: true });
      for (const k of LAMPS) list[k] = () => lamp(k, tl(k));
      list.loupeSize = () => slide('loupeSize', tl('loupeSize'));
      // o lugar é um só, nos dois sentidos
      const axis = (k) => ({ min: -100, max: 100, step: 1, value: Math.round(opt(k) * 100), def: 0, unit: '%' });
      list.panX = () => createPad({ label: tl('camPlace'), x: axis('panX'), y: axis('panY'), down: true, onChange: (x, y) => ((S.opts.panX = x / 100), (S.opts.panY = y / 100), update()) }).el;
      list.panY = null;
      list.focus = () => (opt('blur') > 0 ? make('div', 'ob-stack', ...focusEls(() => opt('focus'), (v) => (S.opts.focus = v))) : '');
      list.zoomIn = () => slide('zoomIn', tl('zoomIn'), { by: 10, show: (v) => `${v / 10}×` });
      if (swarm) Object.assign(list, { sheer: sheerDots, weight: () => slide('weight', tl('dotSize'), { soft: true }), sizeLo: () => range(tl('dotSpan'), 'sizeLo', 'sizeHi', { soft: true }), sizeHi: null });
      // peça de luz: o nome diz o que muda nela, e o limite para onde deixa de mudar
      for (const k of Object.keys(PIECES[S.chart] || {})) {
        const p = pieceOption(S.chart, k);
        if (D.OPTS[k] === true) {
          list[k] = () => createToggleSwitch({ label: p.name, value: !!opt(k), onChange: (v) => set(k, v) }).el;
          continue;
        }
        const quits = (LAMPS.includes(k) || (k === 'density' && S.chart === 'squeeze') || (k === 'bend' && !['dotstars', 'glide', 'dotweek'].includes(S.chart))) && !p.range?.[0]; // faixa com negativo é giro: não desliga
        if (quits) {
          list[k] = () => lamp(k, p.name, p.range ? { rule: p.range } : {});
          continue;
        }
        if (k === 'plan') {
          list[k] = () => planTiles(p.range[1], p.name);
          continue;
        }
        const deg = k === 'bend' && { stems: 46, scanbox: 34 }[S.chart]; // giro se lê em graus
        if (k === 'lean' && Math.max(Math.abs(p.range?.[0] || 0), p.range?.[1] || 0) > 9) {
          list[k] = () => turnOf('lean', p.name, p.range);
          continue;
        }
        const many = ['rills', 'levels', 'pieces', 'bins', 'turns', 'strands'].includes(k) || (k === 'bend' && ['dotstars', 'glide', 'dotweek'].includes(S.chart)); // coisa que se conta sai em número
        const at = deg ? { by: deg, show: (v) => `${v}°` } : many ? { by: 1, show: String } : k === 'spin' ? null : { soft: !p.range || p.range[1] > 2 };
        list[k] = at ? () => slide(k, p.name, { ...at, rule: liveRule(k, p.range) }) : () => createDial({ label: p.name, min: 0, max: 360, value: opt('spin') || 0, def: 0, onChange: (v) => set('spin', v) }).el;
      }
      // o que não vale nesta formação não aparece
      const off = new Set(groups ? ['sizeLo', 'sizeHi', 'tall', 'spin', 'lean', 'orbit', 'focus', 'blur'] : swarm ? ['density'] : S.chart === 'micro' && !opt('loupes') ? ['loupeSize', 'zoomIn'] : []);
      return [...new Set(CHARTS[S.chart].use)].filter((k) => list[k] && alive(k) && !off.has(k) && !(CHARTS[S.chart].own3 && CAMERA.includes(k))).map((k) => [k, list[k]]);
    }
    const DATA = new Set(['zero', 'scale', 'log', 'goal', 'bins', 'trend', 'pieces', 'area', 'apart']);
    const PLACE = new Set(['zoom', 'panX', 'panY']);
    const named = (k) => !!PIECES[S.chart]?.[k]; // a peça deu outro sentido pra ele
    const ofData = (k) => DATA.has(k) && !named(k);
    const ofPlace = (k) => PLACE.has(k) && !named(k);
    const ofIcon = (k) => k === 'dots' || k === 'perRow' || k === 'figure' || (S.chart === 'cosmos' && (k === 'weight' || k === 'sizeLo'));
    const ofLight = (k) => !!CHARTS[S.chart].lit && LIGHTS.has(k);
    /** O desenho do gráfico: quantidade primeiro, depois a forma, a textura e o traço. */
    /** O resto dos ajustes da peça mora em outras abas: um botão pra cada grupo, que já abre no lugar. */
    function moreOf() {
      const rows = setRows();
      const c = CHARTS[S.chart];
      const go = (label, tab, key) => [label, () => (key && open.folds.add(key), openTab(tab), key && setTimeout(() => sidebar.querySelector(`[data-fold="${key}"]`)?.scrollIntoView({ block: 'nearest' }), 60))];
      const list = [];
      if (c.own3 && c.use.some((k) => CAMERA.includes(k))) list.push(go(tl('camera'), 'da-layout', 'l-cam'));
      if (c.lit && rows.some(([k]) => ofLight(k))) list.push(go(tl('lightT'), 'finish', 'e-light'));
      if (parts().native || canIcon() || hasForms()) list.push(go(tl('moreIcons'), 'da-symbols'));
      if (rows.some(([k]) => ofData(k))) list.push(go(tl('moreData'), 'source', 'd-scale'));
      if (!list.length) return [];
      const box = make('div', 'da-more', ...list.map(([label, run]) => createButton({ label, onClick: run }).el));
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', tl('moreOf'));
      return [make('p', 'control-label da-more-title', tl('moreOf')), box];
    }
    function setSection() {
      const rows = setRows().filter(([k]) => !ofData(k) && !ofPlace(k) && !ofIcon(k) && !ofLight(k));
      const COUNT = ['turns', 'rills', 'levels', 'folds', 'bands', 'density'];
      rows.sort(([a], [b]) => COUNT.includes(b) - COUNT.includes(a));
      const els = [make('p', 'da-size', chartName(S.chart)), createButton({ label: tl('swapChart'), onClick: () => ((open.pick = 'charts'), (open.family = familyOf(S.chart)), (open.find = ''), openTab('da-model')) }).el];
      // só linhas: não tem área pra encher de pontos
      if (!['chord', 'parallel', 'line', 'slope', 'rank', 'arcs'].includes(S.chart) && !hasIcons() && (isArt() ? alive('cell') : !['flat', 'fade', 'photo'].includes(fillKind())) && reachNow('cell') !== null) els.push(cellSlider());
      els.push(...rows.map(([, go]) => go()));
      const fill = fillFold();
      if (fill) els.push(fill);
      if (!parts().native && !iconsOn() && !CHARTS[S.chart].lit) els.push(...spanFolds());
      els.push(...strokeFolds());
      // nada pra ajustar aqui com esta tabela: diz onde é, em vez de um cartão vazio
      els.push(...moreOf());
      if (els.length === 2) els.push(make('p', 'control-hint', tl('drawElse')));
      return createSection(tl('drawT'), els, { id: 'da-draw' });
    }

    /** As duas composições antigas se ajeitavam sozinhas ao formato: aqui aparecem como a que estão mostrando. */
    const coverNow = () => ((c, wide) => ({ foot: wide ? 'left' : 'low', top: wide ? 'leftTop' : 'high' })[c] || c)(opt('cover'), ratioNow() > 1.2);
    /** Espaço que o Kata calcula, até a pessoa querer mandar nele. */
    const ownSpace = (k, label, rule, start) => [
      createToggleSwitch({ label: tl('spaceOwn', { x: label.toLowerCase() }), value: opt(k) > 0, onChange: (v) => (history.record(), set(k, v ? start : 0), buildSidebar()) }).el,
      ...(opt(k) > 0 ? [slide(k, label, { rule, def: start * 100 })] : []),
    ];
    /** A folha: formato, câmera, onde fica o título, margem e painéis. */
    function layoutSection() {
      const frame = createFrameTilePicker({
        options: frameOptions(), value: isFull() ? 'full' : S.format,
        onChange: (v) => {
          S.format = v;
          if (v === 'paper' && typeof getPngChoice() !== 'string') setPngSize('A4');
          buildSidebar();
          withViewTransition(() => (relayout(), history.recordSoon()), { element: wrap, name: 'format-preview' });
        },
      });
      const els = [frame.el, ...spaceFolds()];
      if (S.heads) els.push(fold('l-head', tl('headPlace'), () => [
        planGrid({ label: tl('cover'), kind: 'cover', list: COVERS.map((v) => [v, tl('cover_' + v)]), on: (v) => v === coverNow(), onPick: (v) => (history.record(), set('cover', v), buildSidebar()) }).el,
        ...(opt('cover') !== 'none' ? [
          ...ownSpace('coverShare', tl('coverShare'), [0.15, 0.85], 0.4),
          ...(coverNow().startsWith('over') ? [slide('coverVeil', tl('coverVeil'))] : [slide('coverGap', tl('coverGap'))]),
          whole('coverFacts', tl('coverFacts'), (v) => (v ? String(v) : tl('none'))),
          flip('guard', tl('guard')),
        ] : []),
        tabs(tl('align'), opt('align'), ['l', 'c', 'r'].map((v) => ({ value: v, label: tl('a' + v) })), (v) => (history.record(), set('align', v))),
      ], tl('cover_' + coverNow())));
      els.push(fold('l-place', tl('spaceT'), () => [
        slide('margin', tl('margin'), { soft: true }),
        ...setRows().filter(([k]) => ofPlace(k)).map(([, go]) => go()),
        createPad({ label: tl('shiftT'), x: { min: -50, max: 50, step: 1, value: Math.round(opt('shiftX') * 100), def: 0, unit: '%' }, y: { min: -50, max: 50, step: 1, value: Math.round(opt('shiftY') * 100), def: 0, unit: '%' }, down: true, onChange: (x, y) => ((S.opts.shiftX = x / 100), (S.opts.shiftY = y / 100), update()) }).el,
      ]), ...aidFolds());
      return createSection(tl('layoutT'), els, { id: 'da-layout' });
    }

    const showWords = (k, v) => (history.record(), (S[k] = v), pickText(null), buildSidebar(), update());
    const wordSwitch = (k) => createToggleSwitch({ label: tl(k === 'heads' ? 'showHeads' : 'showTags'), value: S[k], onChange: (v) => showWords(k, v) }).el;
    const field = (k, label, most = 300, area) => {
      const i = make(area ? 'textarea' : 'input', area ? 'control-textarea' : 'preset-name-input');
      i.maxLength = most;
      i.dataset.field = k;
      i.value = k === 'prefix' || k === 'suffix' ? S[k] : headNow(k);
      if (area) i.rows = 2;
      if (k === 'prefix' || k === 'suffix') i.placeholder = k === 'prefix' ? { pt: 'R$', ja: '¥' }[langNow()] || '$' : '%';
      i.addEventListener('input', () => ((S[k] = i.value), update()));
      return make('label', 'control', make('span', 'control-label', label), i);
    };
    /** Avisa quando algum nome ou número não coube na arte, ou a letra parou antes do pedido. */
    const fitText = () => {
      const { names, values } = eng.fit();
      return S.tags && ((names && opt('axis')) || (values && opt('values'))) ? tl(names && values ? 'fitBoth' : names ? 'fitNames' : 'fitValues') : '';
    };
    const fitNote = (say = fitText) => {
      const p = hint('');
      p.classList.add('da-fit');
      p.say = say;
      queueMicrotask(() => sayFit([p]));
      return p;
    };
    const sayFit = (list = sidebar.querySelectorAll('.da-fit')) => list.forEach((p) => ((p.textContent = p.say()), (p.hidden = !p.textContent)));
    function wordEls() {
      const els = [wordSwitch('heads')];
      if (S.heads) els.push(field('title', tl('title'), 300, true), field('sub', tl('sub'), 300, true), field('source', tl('credit')), hint(tl(matchMedia('(pointer: coarse)').matches ? 'textTipTouch' : 'textTip')));
      const mine = Object.keys(S.edits).filter((k) => !k.startsWith('peça|'));
      if (mine.length) els.push(createButton({ label: tl('restore'), onClick: () => { history.record(); for (const k of mine) delete S.edits[k]; pickText(null); buildSidebar(); update(); } }).el);
      return els;
    }
    // etiqueta sem lugar não entra: o slider para na última que cabe
    function pinCount(k, show = String) {
      const most = Math.round(reachNow(k)?.[1] || D.OPTS[k][1]);
      return whole(k, tl(k), show, { rule: [D.OPTS[k][0], most, 1], get: () => Math.min(opt(k), most) });
    }
    function pinEls() {
      return [
        pinCount('pinsTop', (v) => (v < 0 ? tl('auto') : String(v))),
        pinCount('pinsLow'),
        slide('pinsSize', tl('pinsSize')),
        slide('pinsFar', tl('pinsFar')),
      ].map((x) => x.el || x);
    }
    function numberEls() {
      const els = [wordSwitch('tags')];
      const show = (k, name, redo) => (alive(k) ? [flip(k, tl(name), redo)] : []);
      if (S.tags) els.push(...show('values', 'showValues', true), ...show('axis', 'showAxis'), ...show('legend', 'showLegend'), ...(opt('legend') && HOW[S.chart] ? [flip('scaleKey', tl('scaleKey'))] : []), fitNote(), flip('pins', tl('pins'), true), ...(opt('pins') ? pinEls() : []), ...show('short', 'short'), tabs(tl('decimals'), opt('decimals'), D.OPTS.decimals.map((v) => ({ value: v, label: v === 'auto' ? tl('auto') : v })), (v) => (history.record(), set('decimals', v))));
      if (S.tags) els.push(createButton({ label: tl('toFonts'), onClick: () => ((open.text = 'name'), openTab('da-fonts')) }).el);
      return [...els, make('div', 'da-two', field('prefix', tl('prefix'), 12), field('suffix', tl('suffix'), 12))];
    }
    /** Bolinhas de cor: a de sempre, a do texto e as do tema. */
    function inkDots(now, go) {
      const row = make('div', 'da-bar-colors');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', tl('edColor'));
      const ink = inks(...colorsNow());
      const dyes = ink.list.slice(0, 8).map((c, i) => ['c' + i, c]);
      const again = dyes.some(([v, c]) => String(c).toLowerCase() === String(ink.fg).toLowerCase() && now !== 'fg');
      [['auto', ''], ...(again ? [] : [['fg', ink.fg]]), ...dyes].forEach(([v, color]) => {
        const b = make('button', 'da-dot' + (v === 'auto' ? ' is-auto' : '') + (now === v ? ' is-on' : ''));
        if (color) b.style.background = color;
        b.title = v === 'auto' ? tl('auto') : color;
        b.setAttribute('aria-label', `${tl('edColor')}: ${b.title}`);
        b.setAttribute('aria-pressed', String(now === v));
        b.addEventListener('click', () => {
          history.record();
          for (const x of row.children) (x.classList.toggle('is-on', x === b), x.setAttribute('aria-pressed', String(x === b)));
          go(v);
        });
        row.append(b);
      });
      return row;
    }
    const fontList = (none) => [
      { value: '', label: none },
      ...Object.keys(SYSTEM_FONTS).map((k) => ({ value: 'sys:' + k, label: tl('sys_' + k) })),
      ...ownFonts().map((n) => ({ value: 'own:' + n, label: n })),
      ...localFonts().filter((n) => !ownFonts().includes(n)).map((n) => ({ value: 'pc:' + n, label: n, group: tl('pcFonts') })),
    ];
    /** A escolha de fonte, com os dois jeitos de trazer outra logo embaixo. */
    function fontPicker(value, none, go, weight = 400) {
      const take = async (v) => {
        if (!v.startsWith('pc:')) return go(v);
        try {
          go(await takeLocalFont(v.slice(3), weight));
        } catch (err) {
          console.warn('Dataviz: fonte', err);
          showToast(tl('fontBad'), { kind: 'error' });
        }
      };
      const row = make('div', 'da-two', ...fontAdder(go));
      if (canListFonts() && !localFonts().length) row.append(createButton({
        label: tl('pcAdd'),
        onClick: async () => {
          try {
            const list = await findLocalFonts();
            showToast(list.length ? tl('pcFound')(list.length) : tl('pcNone'));
            buildSidebar();
          } catch (err) {
            console.warn('Dataviz: fontes', err);
            showToast(tl('pcNone'), { kind: 'error' });
          }
        },
      }).el);
      return [createSelect({ label: tl('edFont'), value, options: fontList(none), onChange: take }).el, row];
    }
    /** Botão de trazer uma fonte do computador; quem pediu recebe o nome dela. */
    function fontAdder(go) {
      const file = make('input');
      Object.assign(file, { type: 'file', accept: '.ttf,.otf,.woff,.woff2', hidden: true });
      file.addEventListener('change', async () => {
        try {
          go(await addFont(file.files[0]));
        } catch (err) {
          console.warn('Dataviz: fonte', err);
          showToast(tl('fontBad'), { kind: 'error' });
        }
      });
      return [createButton({ label: tl('addFont'), onClick: () => file.click() }).el, file];
    }
    /** Só letra: escolhe qual texto, e embaixo está tudo dele. */
    function fontSection() {
      const there = new Set([...(parts().texts || []), ...eng.textKinds()]);
      const gone = (k) => !!S.edits[k]?.hide && ['title', 'sub', 'source'].includes(k);
      const list = TEXTS.filter((k) => (there.has(k) || gone(k)) && (['title', 'sub', 'source', 'fact'].includes(k) ? S.heads : S.tags));
      const all = createToggleSwitch({ label: tl('showAll'), value: S.heads || S.tags, onChange: (v) => (history.record(), (S.heads = S.tags = v), pickText(null), buildSidebar(), update()) }).el;
      if (!list.length) return createSection(tl('fontTab'), [all, hint(tl('noWords'))], { id: 'da-fonts' });
      if (!list.includes(open.text)) open.text = list[0];
      const k = open.text;
      const chips = make('div', 'da-chips');
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', tl('whichText'));
      for (const v of list) {
        const b = make('button', 'da-chip' + (v === k ? ' is-on' : ''), tl('tx_' + v));
        b.setAttribute('aria-pressed', String(v === k));
        b.addEventListener('click', () => ((open.text = v), buildSidebar()));
        chips.append(b);
      }
      const font = fontKey(k);
      const setFont = (v) => (history.record(), (S[font] = v), buildSidebar(), update());
      const sides = (key, auto) => tabs(tl('align'), opt(key), [...(auto ? ['auto'] : []), 'l', 'c', 'r'].map((v) => ({ value: v, label: tl(v === 'auto' ? (k === 'name' || k === 'num' ? 'auto' : 'sameTitle') : 'a' + v) })), (v) => (history.record(), set(key, v)));
      const build = {
        // o mesmo número da caixa em cima da arte: o que foi puxado na mão conta junto
        Size: () => slide(k + 'Size', tl('edSize'), { soft: true, rule: k === 'title' ? liveRule('titleSize', null, true) : ruleOf(k + 'Size'), get: () => opt(k + 'Size') * (S.edits[k]?.s || 1), put: (v) => { delete S.edits[k]?.s; set(k + 'Size', v); } }),
        Weight: () => {
          const has = realWeights(fontNow(S[font] || S.font) || FONT);
          if (has.length > 4) return whole(k + 'Weight', tl('edWeight'), (v) => (v < 300 ? tl('auto') : String(v)), { step: 100, single: true });
          if (has.length < 2) return '';
          const v = opt(k + 'Weight');
          const auto = D.OPTS[k + 'Weight'][0] < 300;
          const now = v < 300 && auto ? '0' : String(has.filter((w) => w <= Math.max(v, 300)).at(-1));
          return tabs(tl('edWeight'), now, [...(auto ? [{ value: '0', label: tl('auto') }] : []), ...has.map((w, i) => ({ value: String(w), label: has.length === 2 ? ['Regular', 'Bold'][i] : String(w) }))], (w) => (history.record(), set(k + 'Weight', w === '0' ? D.OPTS[k + 'Weight'][0] : +w)));
        },
        Gap: () => slide(k + 'Gap', tl('titleGap')),
        Lead: () => slide(k + 'Lead', tl('edLead')),
        Wide: () => slide(k + 'Wide', tl('edWide')),
        Lines: () => whole('subLines', tl('edLines')),
        Align: () => (k === 'title' ? sides('align') : sides(k + 'Align', true)),
        C: () => make('div', 'control', make('span', 'control-label', tl('edColor')), inkDots(opt(k + 'C'), (v) => set(k + 'C', v))),
      };
      const which = make('div', 'control', make('span', 'control-label', tl('whichText')), chips);
      // tirado da arte: aqui ele volta, do jeito que estava
      const back = gone(k) && createToggleSwitch({ label: tl('showThis'), value: false, onChange: () => { history.record(); delete S.edits[k].hide; buildSidebar(); update(); } }).el;
      if (back) return createSection(tl('fontTab'), [all, which, back], { id: 'da-fonts' });
      return createSection(tl('fontTab'), [
        all,
        which,
        ...(['title', 'sub', 'source'].includes(k) ? [field(k, tl('toWrite'), 300, k !== 'source')] : []),
        ...fontPicker(S[font], k === 'title' || !S.font ? 'Space Grotesk' : tl('auto'), setFont, k === 'title' ? opt('titleWeight') : 400),
        ...HAS[k].map((x) => build[x]()).flatMap((el, i) => (i || !['name', 'num'].includes(k) ? [el] : [el, fitNote(() => {
          const got = eng.fit().room[k];
          return got && got < opt(k + 'Size') * 0.97 ? tl('fitSize', { n: Math.round(got * 100) }) : fitText();
        })])),
        fold('t-all', tl('allTexts'), () => [
          createSelect({ label: tl('edFont'), value: S.font, options: fontList('Space Grotesk'), onChange: (v) => (history.record(), (S.font = v), buildSidebar(), update()) }).el,
          slide('textSize', tl('edSize'), { soft: true }),
          createToggleSwitch({ label: tl('crisp'), value: S.crisp, onChange: (v) => ((S.crisp = v), update()) }).el,
        ]),
        hint(tl('oneText')),
      ], { id: 'da-fonts' });
    }

    /** Painéis em volta da peça, ligados a ela por linhas. */
    function aidFolds() {
      const where = opt('aid');
      const again = () => (buildSidebar(), update());
      const sides = tabs(tl('aidWhere'), where, ['none', 'side', 'foot', 'both'].map((v) => ({ value: v, label: tl('aid_' + v) })), (v) => (history.record(), set('aid', v), buildSidebar()));
      const isOn = (k) => where !== 'none' && !!opt('aid' + k);
      // sem painel nenhum, escolher um já abre o espaço dele, e só ele
      const pick = (k, on) => {
        history.record();
        if (where === 'none') for (const p of PANELS) S.opts['aid' + p] = p === k;
        else S.opts['aid' + k] = on;
        if (where === 'none') S.opts.aid = ratioNow() < 0.9 ? 'foot' : 'side';
        again();
      };
      const hud = opt('aidLook') === 'hud';
      const list = [...PANELS, ...(where !== 'none' && hud ? ['Frame'] : [])].map((k) => [k, tl('aid' + k)]);
      const live = PANELS.filter(isOn);
      const els = [fold('l-aid', tl('aid'), () => [
        planGrid({ label: tl('aidPanels'), kind: 'panel', list, on: isOn, many: true, onPick: pick }).el,
        sides,
        ...(where === 'none' ? [] : [
          tabs(tl('aidLook'), opt('aidLook'), ['hud', 'clean'].map((v) => ({ value: v, label: tl('aid_' + v) })), (v) => (history.record(), set('aidLook', v), buildSidebar())),
          slide('aidSize', tl('aidSize')),
          ...(live.length > 1 ? [make('div', 'control-label', tl('aidEach')), ...live.map((k) => slide('w' + k, tl('aid' + k), { soft: true }))] : []),
        ]),
      ], () => (where === 'none' ? tl('none') : String(live.length)))];
      const own = opt('linkBy') === 'own';
      const n = where === 'none' ? 0 : own ? (S.opts.linkOwn || []).length : opt('links');
      els.push(fold('links', tl('links'), () => [
        whole('links', tl('linksN'), (v) => (v ? String(v) : tl('none')), {
          get: () => n,
          put: (v) => {
            const was = n > 0;
            // lido na hora: arrastando de zero pra cima sem soltar, o painel ainda não foi refeito
            if (opt('aid') === 'none' && v) { for (const p of PANELS) S.opts['aid' + p] = false; S.opts.aid = ratioNow() < 0.9 ? 'foot' : 'side'; }
            if (own) S.opts.linkBy = 'high';
            // zerou, e nenhum painel está ligado: o espaço que eles pediram volta pra imagem
            if (!v && opt('aid') !== 'none' && !PANELS.some((p) => opt('aid' + p))) S.opts.aid = 'none';
            set('links', v);
            if (was !== v > 0 || own || where === 'none') buildSidebarSoon();
          },
        }),
        ...(!n && !own ? [] : [
          choose('linkBy', tl('linkBy'), ['high', 'low', 'both', 'middle', 'even', 'own'].map((v) => ({ value: v, label: tl('l_' + v) })), true),
          ...(own ? [valueList({ label: tl('links'), find: tl('linkFind'), none: tl('linkNone'), all: eng.linkable(), chosen: S.opts.linkOwn || [], onChange: (l) => (history.record(), (S.opts.linkOwn = l), update()) })] : []),
          slide('linkSize', tl('linkSize'), { soft: true }),
          slide('linkLine', tl('linkLine'), { soft: true }),
          ...(live.length ? ownSpace('linkSpace', tl('linkSpace'), [0.1, 0.9], 0.5) : []),
          flip('linkBar', tl('linkBar')), flip('linkRank', tl('linkRank')),
          flip('aidNet', tl('aidNet')), flip('aidCross', tl('aidCross')),
        ]),
      ], () => {
        const many = opt('aid') === 'none' ? 0 : opt('linkBy') === 'own' ? (S.opts.linkOwn || []).length : opt('links');
        return many ? String(many) : tl('none');
      }));
      return els;
    }
    // ---- câmera e 3D
    let orbit = null;
    let zoomBar = null;
    /** O que está na tela mexeu na câmera: o painel e a barrinha acompanham, sem refazer nada. */
    function showCam() {
      const c = cam();
      if (!c) return;
      if (orbit?.el.isConnected) orbit.set(c.get('turn'), c.get('elev'));
      if (zoomBar?.el.isConnected && c.zooms) zoomBar.value = Math.round(c.get('zoom') * 100);
      pill.paint();
    }
    let flying = 0;
    /** Vai até a vista escolhida pelo caminho mais curto. */
    function flyTo(id) {
      const c = cam();
      if (!c) return;
      history.record();
      const to = id === 'home' ? [c.base.turn, c.base.elev] : VIEWS[id];
      const from = [c.turns ? c.get('turn') : 0, c.leans ? c.get('elev') : 0, c.zooms ? c.get('zoom') : 1, c.pans ? c.get('panX') : 0, c.pans ? c.get('panY') : 0];
      const spin = ((to[0] - from[0] + 540) % 360) - 180;
      const lay = Math.max(c.low, to[1]) - from[1];
      cancelAnimationFrame(flying);
      const t0 = performance.now();
      const step = (now) => {
        const p = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (now - t0) / 380);
        const e = 1 - (1 - p) ** 3;
        if (c.turns) c.put('turn', (Math.round(from[0] + spin * e) + 720) % 360);
        if (c.leans) c.put('elev', Math.round(from[1] + lay * e));
        // voltar ao começo devolve também o zoom e o lugar
        if (id === 'home') {
          if (c.zooms) c.put('zoom', from[2] + (c.base.zoom - from[2]) * e);
          if (c.pans) for (const [i, k] of [[3, 'panX'], [4, 'panY']]) c.put(k, from[i] + (c.base[k] - from[i]) * e);
        }
        showCam();
        update();
        if (p < 1) return void (flying = requestAnimationFrame(step));
        buildSidebar();
        history.record();
      };
      flying = requestAnimationFrame(step);
    }
    function put3(k, v) {
      history.record();
      S.space[k] = v;
      buildSidebar();
      update();
    }
    /** Um ajuste do 3D que se pode desligar. */
    const maybe = (k, label, zero, start, more = {}) => optional({ id: 'data3:' + k, label, zero, start, get: () => S.space[k], put: (v) => (S.space[k] = v), before: () => history.record(), redo: () => (buildSidebar(), update()), build: () => space(k, label, more) });
    function cameraEls(c) {
      const els = [];
      if (c.turns || c.leans) {
        orbit = createOrbit({
          label: tl('orbitBall'), turn: c.turns ? c.get('turn') : 35, elev: c.leans ? c.get('elev') : 30, range: [c.low, 90], say: (a, e) => `${tl('turn')} ${a}°, ${tl('tilt')} ${e}°`,
          onStart: () => history.record(),
          onChange: (a, e) => { if (c.turns) c.put('turn', a); if (c.leans) c.put('elev', e); pill.paint(); update(); },
          onEnd: () => (history.record(), buildSidebarSoon()),
        });
        const views = make('div', 'da-views');
        for (const id of ['iso', 'top', 'front', 'side']) {
          const b = make('button', 'da-chip', tl('view_' + id));
          const [a, e] = VIEWS[id];
          b.classList.toggle('is-on', (!c.turns || c.get('turn') === a) && (!c.leans || c.get('elev') === Math.max(c.low, e)));
          b.addEventListener('click', () => flyTo(id));
          views.append(b);
        }
        els.push(make('div', 'da-cam', orbit.el, views));
      }
      if (c.zooms) {
        zoomBar = createSlider({ label: tl('zoom'), min: ZOOM[0] * 100, max: ZOOM[1] * 100, step: 1, soft: true, def: 100, value: Math.round(c.get('zoom') * 100), formatValue: pc, onChange: (v) => (zoomAt(c, v / 100), pill.paint(), update()) });
        els.push(zoomBar.el);
      }
      els.push(hint(tl(matchMedia('(pointer: coarse)').matches ? 'camTouch' : 'camTip')));
      const fine = [];
      if (c.turns) fine.push(createDial({ label: tl('turn'), min: 0, max: 360, value: Math.round(c.get('turn')), def: c.base.turn, onChange: (v) => (c.put('turn', v % 360), showCam(), update()) }).el);
      if (c.leans) fine.push(createDial({ label: tl('tilt'), min: c.low, max: 90, value: Math.round(c.get('elev')), def: c.base.elev, onChange: (v) => (c.put('elev', v), showCam(), update()) }).el);
      if (c.pans) {
        const axis = (k) => ({ min: -100, max: 100, step: 1, value: Math.round(c.get(k) * 100), def: 0, unit: '%' });
        fine.push(createPad({ label: tl('camPlace'), x: axis('panX'), y: axis('panY'), down: true, onChange: (x, y) => (c.put('panX', x / 100), c.put('panY', y / 100), pill.paint(), update()) }).el);
      }
      return [...els, ...fine];
    }
    function spaceFolds() {
      const z = S.space;
      const c = cam();
      const own = CHARTS[S.chart].own3;
      orbit = zoomBar = null;
      if (own) {
        if (!c) return [];
        return [fold('l-cam', tl('camera'), () => [...cameraEls(c), ...(c.orbits ? [flip('orbit', tl('orbit'))] : [])])];
      }
      const els = [];
      const main = () => {
        const list = [['none', 'still'], ['sway', 'sway'], ['full', 'full3']];
        const sw = createToggleSwitch({ label: tl('threeOn'), value: z.on, onChange: (v) => put3('on', v) }).el;
        if (!z.on) return [sw];
        return [sw, ...cameraEls(c), tabs(tl('move3'), z.move, list.map(([v, k]) => ({ value: v, label: tl(k) })), (v) => put3('move', v)),
          ...(z.move === 'sway' ? [space('swing', tl('swing'), { by: 1, show: (v) => `${v}°` })] : [])];
      };
      if (z.on) {
        els.push(
          fold('rise', tl('height'), () => [
            space('height', tl('height'), { soft: true }),
            createToggleSwitch({ label: tl('byValue'), value: !z.even, onChange: (v) => put3('even', !v) }).el,
            ...(z.even ? [] : [space('contrast', tl('heightC'), { soft: true }), space('curve', tl('heightCurve'), { soft: true })]),
          ], `${Math.round(z.height * 100)}%`),
          fold('walls', tl('wall'), () => [
            tabs(tl('wall'), z.wall, D.SPACE_OPTS.wall.map((v) => ({ value: v, label: tl('w_' + v) })), (v) => put3('wall', v)),
            ...(z.wall !== 'block' ? [maybe('glass', tl('glass'), 0, 0.6)] : []),
          ], tl('w_' + z.wall)),
          fold('deep', tl('deep'), () => [
            maybe('fog', tl('fog'), 0, 0.5),
            maybe('blur', tl('blur'), 0, 24, { by: 1, show: String }),
            ...(z.blur ? [make('div', 'ob-stack', ...focusEls(() => S.space.focus, (v) => (S.space.focus = v)))] : []),
          ], z.fog || z.blur ? tl('on') : tl('none')),
        );
      }
      return [fold('l-cam', tl('three'), main, tl(z.on ? 'on' : 'none')), ...els];
    }

    /** A barrinha em cima da arte: 2D ou 3D, a vista e o zoom. */
    const pill = (() => {
      const el = make('div', 'da-pill');
      const btn = (label, html, go, cls = '') => {
        const b = make('button', cls);
        b.innerHTML = html;
        b.title = label;
        b.setAttribute('aria-label', label);
        b.addEventListener('click', go);
        return b;
      };
      const ico = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
      const three = btn('', '<b>3D</b>', () => put3('on', !S.space.on), 'da-pill-3');
      const nudge = (k) => () => {
        const c = cam();
        history.record();
        zoomAt(c, c.get('zoom') * k);
        showCam();
        update();
        history.record();
      };
      const views = make('span', 'da-pill-set', ...[
        ['iso', '<path d="M12 3l8 4.600v8.800L12 21l-8-4.600V7.600z"/><path d="M4 7.600l8 4.600 8-4.600M12 12.200V21"/>'],
        ['top', '<path d="M5 5h14v14H5z"/>'],
        ['front', '<path d="M3 17h18M6 17V9h12v8"/>'],
      ].map(([id, d]) => btn('', ico(d), () => flyTo(id), 'is-view is-' + id)));
      // um toque: a peça sem letra nenhuma, e outro traz tudo de volta
      const words = btn('', '<b>Aa</b>', () => { const v = !(S.heads || S.tags); history.record(); S.heads = S.tags = v; pickText(null); buildSidebar(); update(); }, 'da-pill-3');
      const now = btn('', '100%', () => flyTo('home'), 'da-pill-now');
      const less = btn('', ico('<path d="M5 12h14"/>'), nudge(1 / 1.25));
      const plus = btn('', ico('<path d="M12 5v14M5 12h14"/>'), nudge(1.25));
      const zooms = make('span', 'da-pill-set', less, now, plus);
      // a barra cresce pra esquerda: Aa e 3D ficam na ponta fixa, embaixo do mouse
      el.append(views, zooms, words, three);
      return {
        el,
        paint() {
          const c = missing ? null : cam();
          const flat = !CHARTS[S.chart].own3;
          el.hidden = !!missing;
          const read = S.heads || S.tags;
          words.classList.toggle('is-on', read);
          words.setAttribute('aria-pressed', String(read));
          words.title = tl('allText');
          words.setAttribute('aria-label', tl('allText'));
          three.hidden = !flat;
          three.classList.toggle('is-on', S.space.on);
          three.setAttribute('aria-pressed', String(S.space.on));
          three.title = tl('threeOn');
          three.setAttribute('aria-label', tl('threeOn'));
          views.hidden = !c?.turns && !c?.leans;
          zooms.hidden = !c?.zooms;
          for (const b of views.children) {
            const id = b.className.split('is-').at(-1);
            b.title = tl('view_' + id);
            b.setAttribute('aria-label', tl('view_' + id));
          }
          for (const [b, k] of [[less, 'zoomLess'], [plus, 'zoomMore'], [now, 'camHome']]) (b.title = tl(k)), b.setAttribute('aria-label', tl(k));
          if (c?.zooms) now.textContent = `${Math.round(c.get('zoom') * 100)}%`;
          canvas.classList.toggle('can-turn', !!c && (c.turns || c.leans));
          canvas.classList.toggle('can-zoom', !!c?.zooms);
        },
      };
    })();
    wrap.append(pill.el);

    // rodinha: zoom no ponto do mouse
    let wheelEnd = 0;
    canvas.addEventListener('wheel', (e) => {
      const c = missing ? null : cam();
      if (!c?.zooms) return;
      e.preventDefault();
      if (!wheelEnd) history.record();
      clearTimeout(wheelEnd);
      wheelEnd = setTimeout(() => ((wheelEnd = 0), history.record()), 350);
      const [x, y] = inRoom(at(e));
      if (zoomAt(c, c.get('zoom') * Math.exp(-Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0016), x, y)) (showCam(), update());
    }, { passive: false });
    const inRoom = ([x, y]) => {
      const r = eng.room();
      return [(x - r[0]) / r[2] - 0.5, (y - r[1]) / r[3] - 0.5];
    };
    // dois dedos: abrir dá zoom, arrastar muda de lugar
    const pinch = (() => {
      const on = new Map();
      let from = null;
      const read = () => {
        const [a, b] = [...on.values()];
        return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      };
      return {
        down(e) {
          if (e.pointerType !== 'touch') return false;
          on.set(e.pointerId, [e.clientX, e.clientY]);
          if (on.size !== 2 || !cam()?.zooms) return false;
          const c = cam();
          hold = null;
          history.record();
          from = { ...read(), zoom: c.get('zoom'), pan: c.pans ? [c.get('panX'), c.get('panY')] : null };
          return true;
        },
        move(e) {
          if (!on.has(e.pointerId)) return false;
          on.set(e.pointerId, [e.clientX, e.clientY]);
          if (!from || on.size < 2) return false;
          const c = cam();
          const now = read();
          const r = canvas.getBoundingClientRect();
          const [x, y] = inRoom([(from.m[0] - r.left) / r.width, (from.m[1] - r.top) / r.height]);
          c.put('zoom', from.zoom);
          if (from.pan) (c.put('panX', from.pan[0]), c.put('panY', from.pan[1]));
          zoomAt(c, (from.zoom * now.d) / from.d, x, y);
          const q = eng.room();
          if (from.pan) panBy(c, [c.get('panX'), c.get('panY')], (now.m[0] - from.m[0]) / r.width / q[2], (now.m[1] - from.m[1]) / r.height / q[3]);
          showCam();
          update();
          return true;
        },
        up(e) {
          const was = !!from;
          on.delete(e.pointerId);
          if (from && on.size < 2) (from = null), history.record();
          return was;
        },
      };
    })();
    // segurar espaço, Shift ou o botão do meio: a mão muda a peça de lugar
    let spaceDown = false;
    const onSpace = (e) => {
      if (e.code !== 'Space' || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement?.tagName || '') || !cam()?.pans) return;
      spaceDown = e.type === 'keydown';
      canvas.classList.toggle('can-pan', spaceDown);
      e.preventDefault();
    };
    window.addEventListener('keydown', onSpace);
    window.addEventListener('keyup', onSpace);
    let soonTimer = 0;
    // no meio de um arraste o painel não pode ser trocado embaixo do dedo
    const buildSidebarSoon = () => {
      clearTimeout(soonTimer);
      const go = () => mounted === me && buildSidebar();
      if (sidebar.querySelector('.dragging')) addEventListener('pointerup', () => (soonTimer = setTimeout(go, 30)), { once: true });
      else soonTimer = setTimeout(go, 250);
    };

    /** Arrastar o fundo gira a peça? */
    const canTurn = () => !!cam() && (cam().turns || cam().pans);
    const lively = () => S.live && eng.alive();
    const isMoving = () => S.motion !== 'none' || lively() || (S.space.on && S.space.move !== 'none') || (S.fPulse > 0 && true);
    function motionSection() {
      const kinds = ['none', 'grow', ...(canRace({ ...S, table: tableNow(), map: mapAfter() }) ? ['race'] : [])];
      const els = [
        tabs(tl('enter'), kinds.includes(S.motion) ? S.motion : 'none', kinds.map((v) => ({ value: v, label: tl('m_' + v) })), (v) => (history.record(), (S.motion = v), buildSidebar(), update())),
        // linha lisa não tem textura pra mexer: a chave só aparece onde ela funciona
        ...(eng.alive() ? [createToggleSwitch({ label: tl('live'), value: S.live, onChange: (v) => (history.record(), (S.live = v), buildSidebar(), update()) }).el] : []),
      ];
      if (lively() && isArt()) els.push(choose('wave', tl('wave'), D.WAVES.map((v) => ({ value: v, label: tl('v_' + v) }))), slide('force', tl('force'), { soft: true }));
      if (lively()) els.push(createSlider({ label: tl('loops'), min: 1, max: 8, step: 1, value: S.turns, onChange: (v) => ((S.turns = v), update()) }).el);
      if (isMoving()) els.push(createSlider({ label: tl('seconds'), min: 2, max: 30, step: 1, value: S.seconds, formatValue: (v) => `${v} s`, onChange: (v) => ((S.seconds = v), update()) }).el, createButton({ label: tl('replay'), onClick: () => (eng.setPaused(false), eng.replay()) }).el);
      return createSection(tl('motion'), els, { id: 'da-motion' });
    }

    // ---- Sorte
    async function lucky() {
      mine.clear();
      history.record();
      // sorteia de novo se a peça não sair ou ficar quase vazia
      for (let i = 0; i < 5; i++) {
        roll();
        paintOptionsOnly();
        const c = Object.assign(document.createElement('canvas'), { width: 150, height: 190 });
        const why = eng.thumb(c, { dressed: true, later: true });
        if (why === 'wait' || (!why && canvasPresence(c) >= 0.06)) break;
      }
      open.family = familyOf(S.chart);
      pickText(null);
      update();
      eng.replay();
      history.record();
      // a imagem primeiro; o painel, que demora mais pra montar, logo depois
      const turn = ++luckyTurn;
      requestAnimationFrame(() => setTimeout(() => turn === luckyTurn && mounted === me && buildSidebar()));
    }
    let luckyTurn = 0;
    // o que não roda neste aparelho fica de fora do Sorte
    const luckyCharts = (fams) => FAMILIES.filter(([f]) => fams.includes(f)).flatMap(([, l]) => l).filter((c) => !opticFails(c));
    function roll() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      const some = (p) => Math.random() < p;
      const ART = ['flat', 'cloth', 'pixel', 'block', 'relief', 'thread', 'heat', 'light', 'liquid', 'cell', 'panel'];
      const art = luckyCharts(ART);
      const rest = luckyCharts(FAMILIES.map(([f]) => f).filter((f) => !ART.includes(f)));
      for (let i = 0; i < 12; i++) {
        const chart = fresh('dataviz', some(0.65) ? art : rest, { like: familyOf, span: 60 });
        const sample = some(0.2) ? CHARTS[chart].sample : FUN[chart];
        S.chart = chart;
        S.look = '';
        if (!S.data) Object.assign(S, { sample, auto: true, title: null, sub: null, source: null, map: { name: -1, group: -1, vals: [] }, prep: D.fresh().prep });
        S.edits = {};
        // a tabela também varia: quase sempre uma das absurdas, a que faz mais tempo que não sai e serve neste gráfico
        if (!S.data && (some(0.8) || stale('tabela', sample, 6))) {
          const ready = (keys) => keys.map((k) => [stale('tabela', k, 16) + Math.random() * 0.3, k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
          // poucas tentativas: cada uma monta o gráfico inteiro. A dele sempre serve
          const next = ready(Object.keys(ODDITIES)).slice(0, 4);
          S.sample = next.find((k) => ((S.sample = k), !tryChart(chart))) || sample;
        }
        if (tryChart(chart)) continue;
        if (!S.data) remember('tabela', S.sample);
        break;
      }
      applyTheme(freshTheme(themes), themes);
      const glyphs = pick(['mix', 'mix', 'kata', 'round', 'square', 'line', 'cross', 'leaf', 'star', 'stairs', 'own', 'own']);
      const grown = some(0.35);
      S.opts = {
        tones: pick(['steps', 'steps', 'blend', 'blend', 'wash']), glyphs, flip: some(0.15), contrast: pick([1, 1, 1.3, 1.8]), colorCurve: pick([1, 1, 0.7, 1.5]),
        steps: pick([4, 4, 6, 8]), order: pick([0, 1, 2, 3, 4]), warp: some(0.2) ? pick([0.6, 1.2, 2]) : 0, plan: Math.floor(Math.random() * ((PIECES[S.chart]?.plan?.[3] ?? 3) + 1)), wave: pick(D.WAVES),
        ...(glyphs === 'own' && { own: Array.from({ length: pick([3, 4, 5]) }, () => pick(D.SYMBOLS)), climb: pick(['all', 'all', 'color']) }),
        ...(grown && { sizeLo: pick([0.1, 0.25, 0.4]), sizeHi: pick([1.1, 1.4, 1.8]) }), ...(some(0.25) && { turnHi: pick([90, 180, 270, 360]) }),
      };
      S.cell = pick([10, 13, 16, 16, 20, 26]);
      S.fill = fresh('acabamento', ['auto', 'auto', 'riot', ...D.FILLS.filter((v) => v !== 'photo')]);
      S.space = { ...D.SPACE, on: some(0.3), tilt: pick([40, 48, 55, 62]), turn: pick([20, 35, 45, 60, 315, 330]), height: pick([0.8, 1, 1.4, 1.8]), contrast: pick([1, 1.4]), wall: pick(['blend', 'blend', 'fade', 'none']), fog: some(0.3) ? 0.6 : 0, blur: some(0.25) ? pick([20, 40]) : 0, move: some(0.3) ? 'sway' : 'none' };
      S.live = true;
      rollFinish(S, 0.2);
    }

    // ---- exportar
    let saving = false;
    let pngBtn;
    let recBtn;
    async function savePng() {
      if (saving) return;
      saving = true;
      try {
        await saveImage(await eng.exportPNG(getPngSize(), { clear: wantsClear() }), `${nameNow()}.png`);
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
      if (isArt() && eng.alive()) S.live = true;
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
          downloadBlob(res.blob, `${nameNow()}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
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
      sidebar.append(modelSection(), setSection(), sourceSection(), layoutSection(), board.section(), symbolSection(), colorSection(), fontSection(),
        motionSection(), createFinishSection({ state: S, update, rebuild: buildSidebar, svg: true, moves: isMoving, title: tl('effectsT'), always: true, extra: [lightFold()].filter(Boolean) }), picker);
      startThumbs();

      pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      const wasBusy = recBtn?.el.classList.contains('vt-recording');
      recBtn = createButton({ label: tl('video'), variant: 'primary', onClick: record });
      recBtn.el.classList.toggle('vt-recording', !!wasBusy);
      const svgBtn = createButton({
        label: 'SVG',
        onClick: async () => {
          try {
            await saveVector(await eng.exportSVG(isClear()), `${nameNow()}.svg`, S);
            flashExportSuccess(svgBtn.el);
          } catch (err) {
            console.error(err);
            showToast(tl('pngFail'), { kind: 'error' });
          }
        },
      });
      const gifBtn = createGifButton({ canvas: () => canvas, name: nameNow, seconds: () => Math.min(8, S.seconds), locked: () => eng.isBusy(), play: setMoving });
      const dock = createDock({ history, lucky: createButton({ label: tl('lucky'), onClick: lucky }), make: [], other: [svgBtn, gifBtn], png: pngBtn, video: recBtn, studio: { still: (long) => eng.exportPNG(long < 1000 ? long : getPngSize()), canvas: () => canvas, seconds: () => S.seconds, play: setMoving } });
      sidebar.append(dock);
      exportSection = createExportSection({
        ratio: ratioNow, video: true, toTexture: (long) => eng.exportPNG(long), clear: true,
        extra: createOuts({
          eng, name: nameNow, table: tableNow, size: (long) => sizeFor(ratioNow(), long), seconds: () => S.seconds, moving: () => true,
          info: () => ({ ratio: ratioNow(), bg: eng.inkOf('bg'), fg: eng.inkOf('fg'), title: headNow('title'), sub: headNow('sub'), source: headNow('source') }),
          record: async () => (setMoving(), (await eng.recordLoop(videoSize(ratioNow()), null, true))?.blob),
        }),
      });
      dock.before(exportSection.el);
      tabPanel(sidebar, { id: 'data', now: open.tab, onShow: (k) => (k !== open.tab && !document.body.classList.contains('phone-ui') && (pickText(null), dropPiece()), (open.tab = k)) });
      history.refresh();
      sidebar.scrollTop = top;
      pill.paint();
    }

    /** Leva a pessoa pra outra aba do painel; no celular quem troca é a barra de baixo. */
    function openTab(k) {
      open.tab = k;
      buildSidebar();
      if (!document.body.classList.contains('phone-ui')) return;
      const tab = [...document.querySelectorAll('.pp-tab')].find((e) => e.dataset.tab === k || e.dataset.tab?.endsWith(':' + k));
      if (tab && !tab.classList.contains('is-on')) tab.click();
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
      if (over && over.id !== chosen) for (const corners of eng.linesOf(over.id)) list.push(outline({ corners }, 'da-over'));
      if (chosen) for (const corners of eng.linesOf(chosen)) list.push(outline({ corners }, 'da-on'));
      const b = board.sel >= 0 && eng.boxes()[board.sel];
      if (b) {
        const [x, y, w, h] = b;
        list.push(outline({ corners: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] }, 'da-on'));
        const [a, c] = [9 / box.w, 9 / box.h];
        list.push(outline({ corners: [[x + w - a, y + h - c], [x + w + a, y + h - c], [x + w + a, y + h + c], [x + w - a, y + h + c]] }, 'da-grip'));
      }
      veil.replaceChildren(...list);
    }
    const edit = (more) => {
      S.edits[chosen] = { ...S.edits[chosen], ...more };
      update();
    };
    /** No celular a caixa sai da arte (que encolhe) e o painel dá lugar a ela. */
    function seatBar(show) {
      const phone = document.body.classList.contains('phone-ui');
      const home = phone ? document.body : wrap;
      if (bar.parentNode !== home) home.append(bar);
      if (show && phone) document.querySelector('.ps-bar .is-on')?.click();
    }
    function pickText(id) {
      const fresh = id && id !== chosen;
      if (fresh) (seatBar(true), (bar.scrollTop = 0));
      chosen = id;
      over = null;
      piece = null;
      bar.classList.remove('is-piece');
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
      text.addEventListener('keydown', (e) => e.key === 'Enter' && !e.isComposing && (e.preventDefault(), pickText(null)));
      text.addEventListener('input', () => {
        if (!head) return edit({ t: text.value });
        S[id] = text.value;
        const field = sidebar.querySelector(`[data-field="${id}"]`);
        if (field) field.value = text.value;
        update();
      });
      const same = (k, v) => {
        for (const x of [k === 'Size' ? 's' : k === 'Weight' ? 'w' : 'g']) delete S.edits[id]?.[x];
        S.opts[id + k] = v;
        update();
        if (open.tab === 'da-fonts' && open.text === id) buildSidebarSoon();
      };
      const size = head
        ? slide(id + 'Size', tl('edSize'), { soft: true, get: () => opt(id + 'Size') * (e().s || 1), put: (v) => same('Size', v) })
        : createSlider({ label: tl('edSize'), min: 20, max: 600, step: 1, soft: true, def: 100, value: Math.round((e().s || 1) * 100), formatValue: pc, onChange: (v) => edit({ s: v / 100 }) }).el;
      const turn = createDial({ label: tl('edTurn'), min: -180, max: 180, value: e().r || 0, def: 0, onChange: (v) => edit({ r: v }) }).el;
      const chips = inkDots(e().c == null ? 'auto' : typeof e().c === 'number' ? 'c' + e().c : e().c, (v) => {
        if (v !== 'auto') return edit({ c: v === 'fg' ? v : Number(v.slice(1)) });
        delete S.edits[id]?.c;
        update();
      });
      if (TEXTS.includes(hit.kind) && open.text !== hit.kind) {
        open.text = hit.kind;
        if (open.tab === 'da-fonts') buildSidebar();
      }
      /** O resto da letra, só deste texto. */
      const letter = () => {
        const setFont = (v) => {
          history.record();
          if (head) (delete S.edits[id]?.f, (S[fontKey(id)] = v), update(), buildSidebarSoon());
          else edit({ f: v });
          pickText(id);
        };
        const sides = head ? [] : [tabs(tl('align'), e().al || hit.al, ['l', 'c', 'r'].map((v) => ({ value: v, label: tl('a' + v) })), (v) => (history.record(), edit({ al: v })))];
        return [
          make('div', 'da-bar-row da-bar-sliders', createSelect({ label: tl('edFont'), value: e().f || (head ? S[fontKey(id)] : ''), options: fontList(tl('auto')).filter((x) => !x.value.startsWith('pc:')), onChange: setFont }).el, ...sides),
          make('div', 'da-bar-row da-bar-sliders',
            createSlider({ label: tl('edWeight'), single: true, min: 300, max: 700, step: 100, value: e().w || hit.w, onChange: (v) => (head ? same('Weight', v) : edit({ w: v })) }).el,
            createSlider({ label: tl('titleGap'), min: head ? Math.round(D.OPTS[id + 'Gap'][0] * 100) : -12, max: head ? Math.round(D.OPTS[id + 'Gap'][1] * 100) : 80, step: 1, value: Math.round((e().g ?? hit.gap) * 100), formatValue: pc, onChange: (v) => (head ? same('Gap', v / 100) : edit({ g: v / 100 })) }).el),
        ];
      };
      const small = (label, go, cls = '') => {
        const b = make('button', 'da-bar-btn ' + cls, label);
        b.addEventListener('click', go);
        return b;
      };
      bar.replaceChildren(
        make('div', 'da-bar-row', text, small('×', () => pickText(null), 'is-close')),
        make('div', 'da-bar-row da-bar-sliders', size, turn),
        ...(open.item ? letter() : []),
        make('div', 'da-bar-row', chips, small(tl(open.item ? 'edLess' : 'edMore'), () => ((open.item = !open.item), pickText(id))), small(tl('back'), () => { history.record(); delete S.edits[id]; if (head) backHead(id); update(); buildSidebar(); requestAnimationFrame(() => requestAnimationFrame(() => pickText(id))); }), small(tl('hide'), hideText))
      );
      bar.querySelector('.is-close').setAttribute('aria-label', tl('close'));
      bar.classList.toggle('is-low', hit.corners[0][1] < 0.5);
      mark();
      // no computador já dá pra escrever; no celular o teclado taparia a arte
      if (fresh && matchMedia('(hover: hover) and (pointer: fine)').matches) requestAnimationFrame(() => text.isConnected && !hold?.moved && (text.focus({ preventScroll: true }), text.select()));
    }
    /** Uma peça da arte: o valor dela, a cor e o ícone. Só dela ou do grupo todo. */
    let piece = null;
    function pickPiece(m, y, scope) {
      const [name, group, value] = infoOf(m);
      if (chosen) pickText(null);
      tip.hidden = true;
      const both = name && group && name !== group;
      const where = both ? scope || 'o' : name ? 'n' : 'g';
      const id = pieceId(where, where === 'o' ? oneOf(name, group) : where === 'n' ? name : group);
      const e = S.edits[id] || {};
      if (!piece) seatBar(true);
      piece = m;
      const again = () => pickPiece(m, y, where);
      const put = (more) => {
        S.edits[id] = { ...S.edits[id], ...more };
        for (const k of Object.keys(S.edits[id])) if (S.edits[id][k] == null) delete S.edits[id][k];
        if (!Object.keys(S.edits[id]).length) delete S.edits[id];
        update();
      };
      const button = (label, go, cls = '') => {
        const b = make('button', 'da-bar-btn ' + cls, label);
        b.type = 'button';
        b.addEventListener('click', go);
        return b;
      };
      const shut = button('×', dropPiece, 'is-close');
      shut.setAttribute('aria-label', tl('close'));
      const head = make('div', 'da-bar-row', make('div', 'da-bar-item', make('b', '', `${value || name || group} `), make('span', '', [value ? name : '', group && group !== name ? group : ''].filter(Boolean).join(', '))), shut);
      const rows = [head];
      if (canTint(m)) {
        if (both) rows.push(tabs(tl('pieceWho'), where, [{ value: 'o', label: tl('pieceThis') }, { value: 'n', label: tl('pieceAll')(name) }, { value: 'g', label: tl('pieceAll')(group) }], (v) => pickPiece(m, y, v)));
        const dots = inkDots(e.c == null ? 'auto' : typeof e.c === 'number' ? 'c' + e.c : e.c, (v) => (put({ c: v === 'auto' ? null : v === 'fg' ? v : Number(v.slice(1)) }), again()));
        rows.push(make('div', 'control', make('span', 'control-label', tl('edColor')), dots));
        const forms = m.k === 'tile' && !m.art;
        if (m.k === 'glyph' || forms) {
          // a grade fica dentro do cartão: um menu suspenso aqui pulava de lugar e era cortado
          const box = make('div', 'da-picks');
          box.setAttribute('role', 'group');
          box.setAttribute('aria-label', tl('pieceIcon'));
          for (const k of ['', ...D.SYMBOLS.filter((k) => !forms || k.startsWith('k:'))]) {
            const b = make('button', 'da-rung' + ((e.t || '') === k ? ' is-on' : ''), ...(k ? [symbolIcon(k)] : [make('span', '', tl('auto'))]));
            b.type = 'button';
            if (!k) b.classList.add('is-auto');
            b.title = k ? symbolName(k) : tl('auto');
            b.setAttribute('aria-label', b.title);
            b.setAttribute('aria-pressed', String((e.t || '') === k));
            b.addEventListener('click', () => {
              const at = box.scrollTop;
              history.record();
              put({ t: k || null });
              again();
              const next = bar.querySelector('.da-picks');
              if (next) next.scrollTop = at;
            });
            box.append(b);
          }
          rows.push(make('div', 'control', make('span', 'control-label', tl('pieceIcon')), box));
        }
        // o botão fica sempre no lugar: aparecer depois empurrava os ícones debaixo do dedo
        const undo = button(tl('back'), () => (history.record(), delete S.edits[id], update(), again()));
        undo.disabled = !S.edits[id];
        rows.push(undo);
      } else rows.push(make('p', 'control-hint', tl('pieceLight')), button(tl('piecePalette'), () => (dropPiece(), openTab('colors'))));
      bar.replaceChildren(...rows);
      bar.hidden = false;
      bar.classList.toggle('is-low', y < 0.5);
      bar.classList.add('is-piece');
    }
    function dropPiece() {
      if (!piece) return;
      piece = null;
      bar.hidden = true;
    }
    /** Título, subtítulo ou crédito como nasceu: o texto e tudo que foi mexido nele. */
    function backHead(id) {
      if (!S.data) S[id] = null;
      else if (id === 'title' && born) S.title = born;
      else if (id === 'sub' && born) S.sub = null;
      for (const k of ['Size', 'Weight', 'Gap', 'Lead', 'Wide', 'Align', 'C']) delete S.opts[id + k];
      if (id === 'title') delete S.opts.align;
      S[fontKey(id)] = D.fresh()[fontKey(id)];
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
    /** A peça do painel que está no ponto: primeiro o canto da escolhida, depois a de cima. */
    function grabPart(x, y) {
      const all = eng.boxes();
      if (!all.length) return null;
      const s = all[board.sel];
      const [a, b] = [16 / box.w, 16 / box.h];
      if (s && Math.abs(x - s[0] - s[2]) < a && Math.abs(y - s[1] - s[3]) < b) return { i: board.sel, grip: true };
      const inside = ([X, Y, w, h]) => x >= X && x <= X + w && y >= Y && y <= Y + h;
      if (s && inside(s)) return { i: board.sel };
      for (let i = all.length - 1; i >= 0; i--) if (inside(all[i])) return { i };
      return null;
    }
    let lastKind = 'mouse';
    canvas.addEventListener('pointerdown', (e) => {
      lastKind = e.pointerType;
      if (e.button > 1 || missing || pinch.down(e)) return;
      if (e.button === 1 && !cam()?.pans) return;
      const [x, y] = at(e);
      if (aiming && e.button === 0) return void aiming(x, y);
      const grab = !chosen && grabPart(x, y);
      if (grab && e.button === 0) {
        // a escolhida acompanha o dedo; a que não está escolhida só é escolhida no clique
        if (e.pointerType !== 'touch' || grab.i === board.sel) (canvas.setPointerCapture(e.pointerId), (hold = { x, y, e0: [e.clientX, e.clientY], id: e.pointerId, moved: false, part: grab, was: { ...board.now()[grab.i] } }));
        else hold = { x, y, e0: [e.clientX, e.clientY], id: e.pointerId, moved: false, part: grab, tapOnly: true };
        return;
      }
      const hit = eng.textAt(x, y);
      hold = { x, y, e0: [e.clientX, e.clientY], hit, id: e.pointerId, moved: false, was: chosen, edit: hit && { ...S.edits[hit.id] } };
      const c = cam();
      if (c) Object.assign(hold, { turn: c.turns ? c.get('turn') : 0, elev: c.leans ? c.get('elev') : 0, pan: c.pans ? [c.get('panX'), c.get('panY')] : null, slide: e.button === 1 || e.shiftKey || spaceDown });
      if (hold.slide) hold.hit = null;
      if (e.pointerType === 'touch' && !(hit && hit.id === chosen) && !canTurn()) return;
      canvas.setPointerCapture(e.pointerId);
      if (hold.slide || (c && !hit)) canvas.classList.add('is-held');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (pinch.move(e)) return;
      const [x, y] = at(e);
      if (hold && hold.id === e.pointerId) {
        const [dx, dy] = [e.clientX - hold.e0[0], e.clientY - hold.e0[1]];
        if (!hold.moved && Math.hypot(dx, dy) < 5) return;
        if (hold.part) {
          if (hold.tapOnly) return void (hold = null);
          const m = eng.board();
          if (!m) return;
          if (!hold.moved) (history.record(), board.pick(hold.part.i), (tip.hidden = true));
          hold.moved = true;
          const [a, b] = [(x - hold.x) / m.x, (y - hold.y) / m.y];
          if (hold.part.grip) board.size(hold.part.i, hold.was.w + a * 2, hold.was.h + b * 2);
          else board.move(hold.part.i, hold.was.x + a, hold.was.y + b);
          return;
        }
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
        } else if (cam()) {
          const c = cam();
          if (hold.slide) {
            const r = eng.room();
            if (hold.pan) panBy(c, hold.pan, dx / box.w / r[2], dy / box.h / r[3]);
          } else {
            if (c.turns) c.put('turn', Math.round((((hold.turn - (dx / box.w) * 180) % 360) + 360) % 360));
            if (c.leans) c.put('elev', Math.round(Math.min(90, Math.max(c.low, hold.elev + (dy / box.h) * 90))));
          }
          showCam();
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
      canvas.classList.remove('is-held');
      if (pinch.up(e)) return;
      if (!hold || hold.id !== e.pointerId) return;
      const h = hold;
      hold = null;
      if (h.part) {
        if (h.moved) history.record();
        else if (e.type !== 'pointercancel') { board.pick(h.part.i); open.board = true; }
        buildSidebar();
        mark();
        return;
      }
      if (h.moved) {
        if (canTurn() && !h.hit) buildSidebar();
        history.record();
        if (h.hit) bar.querySelector('.da-bar-text')?.blur(); // arrastou: Ctrl+Z desfaz o arrasto, não a letra
        return;
      }
      if (e.type === 'pointercancel') return;
      if (h.hit) return void ((piece = null), pickText(h.hit.id));
      if (chosen) return void pickText(null);
      if (board.sel >= 0) { board.pick(-1); buildSidebar(); mark(); }
      const m = eng.hit(h.x, h.y);
      if (m && infoOf(m).some(Boolean)) pickPiece(m, h.y);
      else dropPiece();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => (lastKind !== 'touch' && (tip.hidden = true), over && ((over = null), mark())));
    // segurando um texto escolhido, ou girando o 3D, a página não rola junto
    // com dois dedos é zoom na arte, não na página
    canvas.addEventListener('touchmove', (e) => (e.touches.length > 1 ? cam()?.zooms : hold && (canTurn() || (hold.hit && hold.was === hold.hit.id))) && e.preventDefault(), { passive: false });
    function showTip(x, y) {
      const m = eng.hit(x, y);
      if (!m?.tip || piece) return void (tip.hidden = true);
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
      if (piece && e.key === 'Escape' && !document.querySelector('dialog[open]')) return void (e.preventDefault(), dropPiece());
      if (!chosen && board.sel >= 0 && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && document.activeElement?.getAttribute('role') !== 'slider') {
        const it = board.now()[board.sel];
        const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (e.key === 'Escape') (board.pick(-1), buildSidebar(), mark());
        else if (e.key === 'Delete' || e.key === 'Backspace') board.remove();
        else if (go) { const k = e.shiftKey ? 0.05 : 0.005; (history.recordSoon(), board.move(board.sel, it.x + go[0] * k, it.y + go[1] * k)); }
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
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
    // veio de um exemplo da Galeria: abre já com o visual dele
    const asked = takePreset('data');
    if (asked) setTimeout(() => useLook(asked));

    let raf = 0;
    const onResize = () => (cancelAnimationFrame(raf), (raf = requestAnimationFrame(relayout)));
    window.addEventListener('resize', onResize);
    // o quadro cresceu sem a janela mudar (outro formato, folha que fechou): desenha de novo, senão estica
    const grew = new ResizeObserver(() => !isFull() && wrap.offsetWidth > box.w * 1.01 && onResize());
    grew.observe(wrap);
    // no celular, abrir uma aba fecha o cartão da arte: nunca dois painéis juntos
    const onTab = (e) => e.target.closest?.('.pp-tabs .pp-tab') && !bar.hidden && (pickText(null), dropPiece());
    document.addEventListener('click', onTab);
    document.addEventListener('fullscreenchange', onResize);
    const offLang = onLangChange(() => {
      resultTitle.textContent = t('tabData');
      pickText(null);
      thumbs.clear();
      missing = null;
      buildSidebar();
      update();
    });
    // o ícone enviado chega um instante depois: redesenha com ele
    const offOwn = onOwnReady(() => (buildSidebarSoon(), update()));
    me.end = () => {
      bar.remove();
      offOwn();
      offLang();
      offKeys();
      history.destroy();
      cleanTheme?.();
      clearTimeout(soonTimer);
      drop(idle);
      cancelAnimationFrame(raf);
      document.querySelector('dialog.da-sheet')?.close();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('click', onTab);
      grew.disconnect();
      document.removeEventListener('fullscreenchange', onResize);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keydown', onSpace);
      window.removeEventListener('keyup', onSpace);
      cancelAnimationFrame(flying);
      window.removeEventListener('paste', onPaste);
      if (window.__kataData?.engine === eng) delete window.__kataData;
      eng.destroy();
    };
    // pra testes, como nas outras abas
    window.__kataData = { get state() { return S; }, engine: eng, update, buildSidebar };
  },

  unmount() {
    mounted?.end?.();
    mounted = null;
  },
};
