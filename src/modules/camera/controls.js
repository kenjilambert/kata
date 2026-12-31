// Os controles de um efeito na Câmera: os mesmos do Studio (mesma regra de
// liga e desliga, mesma ordem), sem Nós, sem linha do tempo e sem modular.
import { FX, PATTERNS, P, makeFx, paramIndex, visible, angleFor } from '../studio/effects.js';
import { offOf, isOff, isTwoWay, muted, turn, lookOf, pairs, workOrder, parents } from '../studio/knobs.js';
import { switchRow, switchPill, stepPick, swatchStrip, tileRow } from '../studio/fxRows.js';
import { swapRamp, toneRamp } from '../studio/dither.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createDial } from '../../ui/controls/dial.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createButton } from '../../ui/controls/button.js';
import { createPad } from '../../ui/controls/pad.js';
import { createSpan } from '../../ui/controls/span.js';
import { createOptionStrip } from '../../ui/phone.js';

const NO_PATTERN = new Set([P.own]); // o desenhado à mão é coisa do Studio
const make = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};

/** Em que partes o efeito se divide: [nome, chaves]. O acabamento é sempre a última. */
export function partsOf(fx, nm, finish) {
  const def = FX[fx.id];
  const seen = (keys) => keys.filter((k) => visible(fx, def.p[paramIndex(fx.id, k)]));
  const own = def.p.filter((p) => !p.fin).map((p) => p.k);
  const fin = seen(def.p.filter((p) => p.fin).map((p) => p.k));
  const main = def.parts ? def.parts.map(([pt, en, keys]) => [nm([pt, en]), seen(keys)]) : [['', seen(own)]];
  return [...main, ...(fin.length ? [[finish, fin]] : [])].filter(([, keys]) => keys.length);
}

/**
 * @param {object} o
 * @param {object} o.fx
 * @param {string[]} o.keys
 * @param {(k: string) => string} o.tl
 * @param {(n: string[]) => string} o.nm
 * @param {() => { bg: string, colors: string[] }} o.palette
 * @param {() => void} o.changed  mexeu num valor
 * @param {() => void} o.rebuild  mudou o que aparece na lista
 */
export function effectRows({ fx, born = null, keys, tl, nm, palette, changed, rebuild }) {
  const def = FX[fx.id];
  const list = () => def.p.map((q) => visible(fx, q)).join();
  const flip = (p, on) => (turn(fx, p, on), changed(), rebuild());

  function control(p, i) {
    const label = nm(p.n);
    const home = born?.v[i] ?? p.def; // a setinha volta pro que o preset trouxe
    const set = (v) => {
      const before = list();
      fx.v[i] = v;
      changed();
      // só o que é escolha muda a lista na hora; slider espera soltar o dedo
      if (before !== list()) (p.t === 's' || p.k === 'pat' ? rebuild() : addEventListener('pointerup', () => setTimeout(rebuild, 30), { once: true }));
    };
    if (p.k === 'pat')
      return createOptionStrip({
        label,
        options: PATTERNS.map(([, pt, en], k) => ({ value: String(k), label: nm([pt, en]) })).filter((o) => !NO_PATTERN.has(+o.value)),
        value: String(fx.v[i]),
        onChange(v) {
          const an = paramIndex('dither', 'angle');
          if (fx.v[an] === angleFor(fx.v[i])) fx.v[an] = angleFor(+v);
          set(+v);
        },
      }).el;
    const look = lookOf(fx.id, p);
    if (look === 'dial') return createDial({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], def: home, onChange: set }).el;
    if (look === 'order') {
      const tones = () => swapRamp(toneRamp(palette().colors.slice(0, 8), palette().bg), fx.v[i] ?? 1);
      const mid = make('span', 'fx-now', swatchStrip(tones()));
      const n = p.max - p.min + 1;
      return stepPick({ label, prev: tl('prev'), next: tl('next'), middle: mid, onStep: (d) => (set(((fx.v[i] + d - p.min + n) % n) + p.min), mid.replaceChildren(swatchStrip(tones()))) });
    }
    if (look === 'tones') {
      const tones = toneRamp(palette().colors.slice(0, 8), palette().bg);
      return tileRow({ label, value: fx.v[i], items: p.opts.map((o, k) => ({ word: nm(o), paint: (b) => (b.style.background = tones[k % tones.length]) })), onChange: set });
    }
    if (p.t === 'r') {
      const s = createSlider({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], def: home, soft: p.unit !== '°', formatValue: (v) => `${v}${p.unit}`, onChange: set }).el;
      if (look === 'hue') s.classList.add('rs-tint', 'rs-hue');
      return s;
    }
    if (p.t === 'n' && p.max - p.min > 30) return createSlider({ label, min: p.min, max: p.max, step: 1, value: fx.v[i], def: home, soft: true, onChange: set }).el;
    if (p.t === 'n') return createStepper({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], onChange: set }).el;
    if (p.t === 't') return switchRow(fx.v[i] === 1, label, (v) => flip(p, v));
    if (p.t === 'd') return createButton({ label, onClick: () => set(1 + Math.floor(Math.random() * 98)) }).el;
    return createOptionStrip({ label, options: p.opts.map((o, k) => ({ value: String(k), label: nm(o) })), value: String(fx.v[i]), onChange: (v) => set(+v) }).el;
  }
  // dois controles que são um só: um lugar na imagem, ou um começo e um fim
  function pair(k, [kind, k2, name, way]) {
    const [i, j] = [paramIndex(fx.id, k), paramIndex(fx.id, k2)];
    const [a, b] = [def.p[i], def.p[j]];
    const one = (p, n) => ({ label: nm(p.n), min: p.min, max: p.max, step: p.step, value: fx.v[n], def: born?.v[n] ?? p.def, unit: p.unit || '' });
    const set = (x, y) => ((fx.v[i] = x), (fx.v[j] = y), changed());
    return kind === 'pad'
      ? createPad({ label: nm(name), x: one(a, i), y: one(b, j), ...way, onChange: set }).el
      : createSpan({ label: nm(name), from: one(a, i), to: one(b, j), min: a.min, max: a.max, step: a.step, unit: a.unit || '', onChange: set }).el;
  }

  const two = pairs(fx.id);
  const home = parents(fx.id);
  const out = [];
  for (const k of workOrder(fx.id, keys)) {
    const i = paramIndex(fx.id, k);
    const p = def.p[i];
    const lead = Object.keys(two).find((x) => two[x]?.[1] === k);
    if (two[k] === null && keys.includes(lead)) continue; // já saiu junto com o par
    let el;
    if (two[k] && keys.includes(two[k][1])) el = pair(k, two[k]);
    else {
      const can = offOf(fx.id, p) !== null;
      const off = can && isOff(fx, p);
      if (off && (!isTwoWay(p) || muted(fx, p))) el = switchRow(false, nm(p.n), () => flip(p, true));
      else {
        el = control(p, i);
        if (can && !off) el = make('div', 'ph-param has-sw is-solo', el, switchPill(true, nm(p.n), () => flip(p, false)));
      }
    }
    if (home[k] && keys.includes(home[k])) el.classList.add('is-kid');
    out.push(el);
  }
  return out;
}

/** Tudo como o efeito nasceu (ou como o preset deixou). */
export const sameValues = (fx, born) => !!born && !fx.z && fx.v.join() === born.v.join() && fx.m === born.m;
export const bornAs = (fx) => ({ ...makeFx(fx.id), v: [...fx.v], m: fx.m });
