// Uma lista de ajustes em que cada um se liga e desliga. Desligado é uma linha
// só, com a chave na frente do nome; ligado, abre o controle dele e, logo
// embaixo, o que depende dele. É a lista do Acabamento e das Peças soltas.
import { createSlider } from './controls/slider.js';
import { createDial } from './controls/dial.js';
import { createPad } from './controls/pad.js';
import { aimButton } from './aimOnArt.js';
import { switchPill, switchRow } from '../modules/studio/fxRows.js';

const kept = new Map(); // o valor que cada um tinha quando foi desligado

/**
 * @param {object} o
 * @param {string} o.id       um por lista e por aba
 * @param {{k:string,label:string,min:number,max:number,unit?:string,def:number,start?:number,plain?:boolean,look?:string,kid?:boolean,flat?:boolean}[]} o.defs
 *   home: pra onde vai o duplo clique, quando não é o começo (start);
 *   kid: depende de outro e fica recuado embaixo dele (flat: sem recuo); plain: não é de ligar, é de acertar (zoom, brilho); look: 'dial' ou a cor da barra ('hue', 'sa')
 * @param {(k:string)=>number} o.get
 * @param {(k:string,v:number)=>void} o.put
 * @param {(k:string)=>boolean} o.needs    este aparece agora?
 * @param {()=>void} o.changed             depois de qualquer mexida
 */
export function createSwitchList({ id, defs, get, put, needs = () => true, changed }) {
  const rows = {};
  const sheet = {};
  const key = (k) => `${id}:${k}`;
  const isOn = (d) => get(d.k) !== d.def;
  function flip(d, on, quiet) {
    if (on) put(d.k, kept.get(key(d.k)) ?? d.start ?? d.max);
    else {
      // arrastado até o desligado: não há valor pra guardar, e guardar esse matava a chave
      isOn(d) ? kept.set(key(d.k), get(d.k)) : kept.delete(key(d.k));
      put(d.k, d.def);
    }
    draw(d);
    if (!quiet) {
      changed();
      // a chave continua na mão de quem veio pelo teclado
      rows[d.k].querySelector('[role=switch]')?.focus({ preventScroll: true });
    }
  }
  function draw(d) {
    const box = rows[d.k];
    const live = d.plain || d.kid || isOn(d);
    if (!live) return box.replaceChildren(switchRow(false, d.label, () => flip(d, true)));
    if (d.look === 'none') return;
    // dois números que são um lugar: um ponto pra arrastar, ou um clique na própria arte
    if (d.look === 'pad') {
      const mate = defs[defs.indexOf(d) + 1];
      const axis = (x) => ({ min: x.min, max: x.max, step: 1, value: get(x.k), def: x.def, unit: x.unit || '' });
      const set = (x, y) => (put(d.k, Math.round(x)), put(mate.k, Math.round(y)), changed());
      // na arte o zero fica em cima, como no Figma: só o número mostrado vira, o guardado não
      const top = { ...axis(mate), value: mate.max + mate.min - get(mate.k), def: mate.max + mate.min - mate.def };
      return box.replaceChildren(createPad({ label: d.label, x: axis(d), y: top, down: true, onChange: (x, y) => set(x, mate.max + mate.min - y) }).el, aimButton((x, y) => (set(x * 100, 100 - y * 100), draw(d))));
    }
    const dial = d.look === 'dial';
    const el = (dial ? createDial : createSlider)({
      label: d.label, min: d.min, max: d.max, step: 1, value: get(d.k),
      // desligar é da chave; a setinha volta pro começo dele, ligado
      def: d.home ?? (d.plain || d.kid ? d.def : d.start ?? d.def),
      ...(dial ? {} : { soft: d.max > 200, formatValue: (v) => `${v}${d.unit || ''}` }),
      onChange: (v) => (put(d.k, v), changed()),
    }).el;
    if (d.look && !dial) el.classList.add('rs-tint', 'rs-' + d.look);
    if (d.plain || d.kid) return box.replaceChildren(el);
    const row = document.createElement('div');
    row.className = 'ph-param has-sw is-solo';
    row.append(el, switchPill(true, d.label, () => flip(d, false)));
    box.replaceChildren(row);
  }
  for (const d of defs) {
    sheet[d.k] = d;
    rows[d.k] = document.createElement('div');
    rows[d.k].className = 'sw-row' + (d.kid && !d.flat ? ' is-kid' : '');
    draw(d);
  }
  const sync = () => defs.forEach((d) => (rows[d.k].hidden = !needs(d.k)));
  sync();
  return {
    rows, sync,
    /** Quantos estão ligados, contando só os que se veem. */
    count: (keys) => keys.filter((k) => sheet[k] && !sheet[k].kid && needs(k) && isOn(sheet[k])).length,
    /** Tem algo guardado pra voltar? */
    waiting: (keys) => keys.some((k) => kept.has(`${key(k)}:all`)),
    /** Um grupo inteiro de uma vez: apaga os ligados, ou acende os mesmos. */
    turnAll(keys, on) {
      const mine = keys.map((k) => sheet[k]).filter((d) => d && !d.kid);
      for (const d of mine) {
        const mark = `${key(d.k)}:all`;
        if (on ? !kept.has(mark) : !isOn(d)) continue;
        if (on) kept.delete(mark);
        else kept.set(mark, 1);
        flip(d, on, true);
      }
      changed();
    },
    forget: (keys) => keys.forEach((k) => kept.delete(`${key(k)}:all`)),
  };
}

/** Um ajuste só, com a mesma chave na frente do nome. */
export const switchOne = (id, d, get, put, changed) => createSwitchList({ id, defs: [{ ...d, k: 'v' }], get, put: (_, v) => put(v), changed }).rows.v;
