// A janela de configurações (ui/settings.js abre de qualquer aba) e o menu da ruler e das guides.
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createButton } from '../../ui/controls/button.js';
import { leave } from '../../ui/motion.js';
import { UNITS, GUIDE_INKS, WHEELS, BACKS, RANGES, showUnit, LAY, withLayout } from './prefs.js';

const el = (tag, cls, ...kids) => {
  const e = Object.assign(document.createElement(tag), { className: cls });
  e.append(...kids.filter(Boolean));
  return e;
};
const hint = (text) => el('p', 'control-hint', text);
let page = 'kata';

export function openPrefs({ prefs, tl, effects, midi, keysList, general, page: start, onLang }) {
  document.querySelector('dialog.ph-prefs')?.close();
  if (start) page = start;
  const { P, set } = prefs;
  const d = el('dialog', 'ph-prefs');
  const head = el('h2', '');
  const body = el('div', 'ph-prefs-body');
  const on = (k, word) => createToggleSwitch({ label: tl(word), value: P[k], onChange: (v) => (set(k, v), draw()) }).el;
  const one = (k, word, list) => createSegmented({ label: tl(word), options: list.map((v) => ({ value: v, label: tl(`pf_${v}`) })), value: P[k], onChange: (v) => (set(k, v), draw()) }).el;
  const bar = (k, word, step, unit, def) => createSlider({ label: tl(word), min: RANGES[k][0], max: RANGES[k][1], step, value: P[k], def, formatValue: (v) => `${v}${unit}`, onChange: (v) => set(k, v) }).el;
  const ink = (k, word) => {
    const i = Object.assign(document.createElement('input'), { type: 'color', className: 'ph-any is-on', value: P[k] });
    i.setAttribute('aria-label', tl(word));
    i.addEventListener('input', () => set(k, i.value));
    return el('label', 'ph-prefs-ink', el('span', 'control-label', tl(word)), i);
  };
  let list = typeof effects === 'function' ? null : effects;
  const PAGES = {
    kata: () => general.rows(d),
    size: () => [
      one('unit', 'pfUnit', UNITS),
      ...(['px', '%'].includes(P.unit) ? [] : [bar('dpi', 'pfDpi', 1, ' dpi', 300)]),
      on('hud', 'pfHud'),
      one('back', 'pfBack', BACKS),
      ...(P.back === 'own' ? [ink('backInk', 'pfOwnBack')] : []),
      bar('outside', 'pfOutside', 1, '%', 25),
      hint(tl('pfOutsideHint')),
    ],
    guides: () => [
      on('ruler', 'rlRuler'), on('guides', 'rlGuides'), on('lock', 'rlLock'),
      one('ink', 'pfInk', GUIDE_INKS),
      bar('thick', 'pfThick', 0.5, ' px', 1), on('dash', 'pfDash'),
      on('snap', 'pfSnap'),
      ...(P.snap ? [on('toGuides', 'pfToGuides'), on('toEdges', 'pfToEdges'), on('toLayers', 'pfToLayers'), bar('near', 'pfNear', 1, ' px', 8)] : []),
    ],
    hand: () => [
      one('wheel', 'pfWheel', WHEELS),
      hint(tl('pfWheelHint')),
      on('wheelSlider', 'pfWheelSlider'), on('pick', 'pfPick'),
      bar('nudge', 'pfNudge', 0.1, ' px', 1), bar('big', 'pfBig', 1, '×', 10), bar('turn', 'pfTurn', 1, '°', 15),
      createButton({ label: tl('pfKeys'), onClick: () => (d.close(), keysList()) }).el,
    ],
    fx: () => !list ? (effects().then((l) => ((list = l), d.open && page === 'fx' && draw()), () => {}), [hint(tl('pfWait'))]) : [
      hint(tl('pfSlotsHint')),
      ...P.slots.map((id, i) => createSelect({ label: tl('pfSlot').replace('{n}', i + 1), options: [{ value: '', label: tl('pfNone') }, ...list], value: id, onChange: (v) => set('slots', P.slots.map((x, k) => (k === i ? v : x))) }).el),
    ],
    midi: () =>
      midi.can()
        ? [
            createToggleSwitch({ label: tl('pfMidi'), value: P.midi, onChange: async (v) => {
              if (!v) midi.off();
              else
                try {
                  const n = await midi.on();
                  note = n ? tl('pfMidiN').replace('{n}', n) : tl('pfMidiZero');
                } catch {
                  note = tl('pfMidiNo');
                  v = false;
                }
              set('midi', v);
              draw();
            } }).el,
            ...(note ? [hint(note)] : []),
            hint(tl('pfMidiHint')),
            ...(P.midi ? [on('endless', 'pfEndless'), hint(tl('pfEndlessHint'))] : []),
            ...(midi.count() ? [createButton({ label: tl('pfForget').replace('{n}', midi.count()), onClick: () => (midi.forget(), draw()) }).el] : []),
            hint(tl('pfOther')),
          ]
        : [hint(tl('pfMidiCant')), hint(tl('pfOther'))],
  };
  // só no toque: sem mouse, teclado nem MIDI, as páginas deles não servem
  if (!matchMedia('(any-pointer: fine)').matches) {
    delete PAGES.hand;
    if (!midi.can()) delete PAGES.midi;
  }
  if (!PAGES[page]) page = 'kata';
  let note = '';
  const foot = el('div', 'ob-dock-row');
  const tabs = el('div', 'ph-prefs-tabs');
  tabs.setAttribute('role', 'tablist');
  function draw() {
    const top = body.scrollTop;
    const at = document.activeElement?.getAttribute?.('aria-label') || document.activeElement?.textContent;
    tabs.replaceChildren(...Object.keys(PAGES).map((k) => {
      const b = el('button', 'ph-prefs-tab', k === 'kata' ? general.name() : tl('pf_' + k));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(k === page));
      b.addEventListener('click', () => ((page = k), draw(), (body.scrollTop = 0), tabs.querySelector('[aria-selected=true]').focus()));
      return b;
    }));
    head.textContent = general.title();
    d.setAttribute('aria-label', general.title());
    foot.replaceChildren(
      createButton({ label: tl('pfReset'), onClick: () => (page === 'kata' ? general.reset() : prefs.reset(), draw()) }).el,
      createButton({ label: tl('pfDone'), variant: 'primary', onClick: shut }).el
    );
    body.replaceChildren(...(page === 'kata' ? [] : [hint(tl('pfOnly'))]), ...PAGES[page]());
    body.scrollTop = top;
    if (at) [...d.querySelectorAll('button, [role=slider], [role=switch], [role=radio]')].find((b) => (b.getAttribute('aria-label') || b.textContent) === at)?.focus({ preventScroll: true });
  }
  const shut = () => !d.inert && leave(d, d, () => d.close());
  d.append(head, tabs, body, foot);
  const quiet = onLang(() => draw());
  d.addEventListener('click', (e) => e.target === d && shut());
  d.addEventListener('cancel', (e) => (e.preventDefault(), shut()));
  d.addEventListener('close', () => (quiet(), d.remove()));
  draw();
  document.body.append(d);
  d.showModal();
}

// ---- o menu da ruler: tudo de alinhar por linha, com as colunas ao vivo ----
const lay = { ...LAY };
export function createGuidesMenu({ stage, root, side, prefs, S, tl, size, btn, view, change, clear, record }) {
  const { P, set } = prefs;
  let menu = null;
  let seen; // o último desenho que o menu mostrou
  let shy = []; // gutter só existe de duas colunas pra cima
  const read = () => ((seen = JSON.stringify(S.gd?.lay)), Object.assign(lay, S.gd?.lay || { cols: 0, rows: 0, mx: 0, my: 0 }));
  const outside = (e) => !menu.contains(e.target) && !btn.contains(e.target) && !e.target.closest?.('.ph-rule, .ph-guides, .control-select-panel') && shut();
  const esc = (e) => e.key === 'Escape' && !e.defaultPrevented && !e.target.closest?.('.rs-input') && (e.preventDefault(), e.stopImmediatePropagation(), shut(), btn.focus());
  function shut() {
    menu?.remove();
    menu = null;
    btn.setAttribute('aria-expanded', 'false');
    removeEventListener('pointerdown', outside, true);
    removeEventListener('keydown', esc, true);
  }
  // as guides das colunas trocam sozinhas; as que a pessoa puxou ficam
  function build() {
    S.gd = withLayout(S.gd, lay, size());
    seen = JSON.stringify(S.gd?.lay);
    for (const [k, el] of shy) el.hidden = lay[k] < 2;
    if (!P.guides) set('guides', true);
    change();
    clearTimeout(build.t);
    build.t = setTimeout(record, 400);
  }
  function fill() {
    const flip = (label, value, onChange) => createToggleSwitch({ label, value, onChange: (v) => (onChange(v), menu && fill()) }).el;
    const num = (k, word, max) => createSlider({ label: tl(word), min: 0, max, step: 1, value: lay[k], def: 0, formatValue: (v) => String(v), onChange: (v) => ((lay[k] = v), build()) }).el;
    const len = (k, word, i) => createSlider({ label: tl(word), min: 0, max: 300, step: 1, value: lay[k], def: LAY[k], formatValue: (v) => `${showUnit((v / 1000) * (Math.min(...size()) / size()[i]), size()[i], P)} ${P.unit}`, onChange: (v) => ((lay[k] = v), build()) }).el;
    const top = menu.scrollTop;
    const [gx, gy] = [len('gx', 'rlGx', 0), len('gy', 'rlGy', 1)];
    shy = [['cols', gx], ['rows', gy]];
    for (const [k, el] of shy) el.hidden = lay[k] < 2;
    menu.replaceChildren(
      el('h3', '', tl('rlTitle')),
      flip(tl('rlRuler'), P.ruler, (v) => set('ruler', v)),
      flip(tl('rlGuides'), P.guides, (v) => set('guides', v)),
      flip(tl('rlLock'), P.lock, (v) => set('lock', v)),
      ...view().map(([label, value, onChange]) => flip(label, value, onChange)),
      el('h4', '', tl('rlLay')),
      num('cols', 'rlCols', 24), gx, len('mx', 'rlMx', 0),
      num('rows', 'rlRows', 24), gy, len('my', 'rlMy', 1),
      el('div', 'ob-dock-row ph-fitrow',
        createButton({ label: tl('rlMid'), onClick: () => ((S.gd = { ...S.gd, x: [...new Set([...(S.gd?.x || []), 0.5])], y: [...new Set([...(S.gd?.y || []), 0.5])] }), P.guides || set('guides', true), change(), record()) }).el,
        createButton({ label: tl('rlClear'), onClick: () => (clear(), read(), fill()) }).el
      ),
      hint(tl('rlHint'))
    );
    menu.scrollTop = top;
  }
  // do lado da peça, nunca em cima: cobre o painel de camadas enquanto está aberto
  function place() {
    const [s, p] = [stage.getBoundingClientRect(), side.getBoundingClientRect()];
    const free = p.width > 220 && p.left >= s.right - 4 && p.height > 200;
    menu.classList.toggle('is-side', free);
    if (free) Object.assign(menu.style, { left: `${p.left}px`, top: `${p.top}px`, width: `${p.width}px`, maxHeight: `${Math.min(p.height, innerHeight - p.top - 8)}px` });
    (free ? root : stage).append(menu);
  }
  // desfazer e refazer com o menu aberto: os números acompanham
  const sync = () => menu && seen !== JSON.stringify(S.gd?.lay) && (read(), fill());
  return Object.assign(() => {
    if (menu) return shut();
    read();
    menu = el('div', 'ph-space ph-space-g');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', tl('rlTitle'));
    fill();
    place();
    btn.setAttribute('aria-expanded', 'true');
    addEventListener('pointerdown', outside, true);
    addEventListener('keydown', esc, true);
  }, { sync });
}
