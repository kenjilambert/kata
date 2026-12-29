// Zoom, lugar e vistas direto na arte: rodinha dá zoom no ponto do mouse, dois
// dedos também, arrastar muda de lugar, e uma barrinha de vidro no canto mostra
// quanto de zoom tem. Cada aba diz como guarda isso.
import { getLang, onLangChange } from '../core/i18n.js';

const WORDS = {
  pt: { less: 'Menos zoom', more: 'Mais zoom', home: 'Voltar ao começo', iso: 'Isométrica', top: 'De cima', front: 'De frente', side: 'De lado' },
  en: { less: 'Zoom out', more: 'Zoom in', home: 'Back to start', iso: 'Isometric', top: 'Top', front: 'Front', side: 'Side' },
};
const ICONS = {
  iso: '<path d="M12 3l8 4.600v8.800L12 21l-8-4.600V7.600z"/><path d="M4 7.600l8 4.600 8-4.600M12 12.200V21"/>',
  top: '<path d="M5 5h14v14H5z"/>',
  front: '<path d="M3 17h18M6 17V9h12v8"/>',
};
export const viewWord = (id) => (WORDS[getLang()] || WORDS.pt)[id];

/**
 * @param {object} o
 * @param {HTMLElement} o.stage     onde a barrinha mora e os gestos valem
 * @param {() => HTMLElement} o.area   o desenho: os pontos contam de 0 a 1 dentro dele
 * @param {[number, number]} o.range   menor e maior zoom (1 = 100%)
 * @param {() => number} o.zoom
 * @param {(z:number,u:number,v:number)=>void} o.setZoom   u e v: o ponto que fica parado
 * @param {(du:number,dv:number)=>void} [o.pan]            quanto o desenho andou, em partes dele
 * @param {boolean} [o.drag]    arrastar puro já muda de lugar (senão, só com Shift ou o botão do meio)
 * @param {(id:string)=>void} [o.fly]    vai pra uma vista
 * @param {string[]} [o.views]
 * @param {() => void} o.home
 * @param {() => boolean} [o.off]   nada disso vale agora
 * @param {{record():void}} o.history
 */
export function createStageView({ stage, area, range, zoom, setZoom, pan, drag = false, fly, views = [], home, off = () => false, history }) {
  const el = document.createElement('div');
  el.className = 'da-pill';
  const marks = [];
  const btn = (id, html, go, cls = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.innerHTML = html;
    b.addEventListener('click', go);
    marks.push([b, id]);
    return b;
  };
  const ico = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
  const once = (go) => () => (history.record(), go(), paint(), history.record());
  const clamp = (z) => Math.min(range[1], Math.max(range[0], z));
  const zoomTo = (z, u = 0.5, v = 0.5) => {
    const to = Math.round(clamp(z) * 1000) / 1000;
    if (to !== zoom()) setZoom(to, u, v);
    paint();
  };
  const now = btn('home', '100%', once(home), 'da-pill-now');
  const set = document.createElement('span');
  set.className = 'da-pill-set';
  set.append(btn('less', ico('<path d="M5 12h14"/>'), once(() => zoomTo(zoom() / 1.25))), now, btn('more', ico('<path d="M12 5v14M5 12h14"/>'), once(() => zoomTo(zoom() * 1.25))));
  const looks = document.createElement('span');
  looks.className = 'da-pill-set';
  looks.append(...views.map((id) => btn(id, ico(ICONS[id]), once(() => fly(id)), 'is-view')));
  if (views.length) el.append(looks);
  el.append(set);
  const words = () => marks.forEach(([b, id]) => ((b.title = viewWord(id)), b.setAttribute('aria-label', viewWord(id))));
  function paint() {
    el.hidden = off();
    now.textContent = `${Math.round(zoom() * 100)}%`;
  }
  words();
  paint();
  stage.append(el);
  // o toque na barrinha não é um toque na arte
  for (const k of ['pointerdown', 'wheel', 'dblclick']) el.addEventListener(k, (e) => e.stopPropagation());

  const spot = (x, y) => {
    const r = area().getBoundingClientRect();
    return [(x - r.left) / r.width, (y - r.top) / r.height];
  };
  let still = 0;
  const onWheel = (e) => {
    if (off() || !e.target.closest || el.contains(e.target)) return;
    e.preventDefault();
    if (!still) history.record();
    clearTimeout(still);
    still = setTimeout(() => ((still = 0), history.record()), 350);
    const d = Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 30 : 1)));
    zoomTo(zoom() * Math.exp(-d * 0.0016), ...spot(e.clientX, e.clientY));
  };
  // um dedo ou o mouse muda de lugar; dois dedos dão zoom
  const on = new Map();
  let held = null;
  const two = () => {
    const [a, b] = [...on.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: spot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
  };
  const onDown = (e) => {
    if (off() || el.contains(e.target)) return;
    if (e.pointerType === 'touch') {
      on.set(e.pointerId, [e.clientX, e.clientY]);
      if (on.size === 2) {
        e.stopImmediatePropagation();
        history.record();
        held = { two: true, ...two(), zoom: zoom() };
        // o primeiro dedo já tinha pegado a arte: solta
        for (const id of on.keys()) stage.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch' }));
        return;
      }
    }
    if (!pan || !(e.button === 1 || (e.button === 0 && (e.shiftKey || drag)))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    history.record();
    held = { at: spot(e.clientX, e.clientY), id: e.pointerId };
    stage.classList.add('is-panning');
    try { stage.setPointerCapture(e.pointerId); } catch { /* sem captura, segue pela janela */ }
  };
  const onMove = (e) => {
    if (on.has(e.pointerId)) on.set(e.pointerId, [e.clientX, e.clientY]);
    if (!held) return;
    if (held.two) {
      if (on.size < 2) return;
      e.stopImmediatePropagation();
      const t = two();
      zoomTo((held.zoom * t.d) / Math.max(1, held.d), ...t.m);
      pan?.(t.m[0] - held.m[0], t.m[1] - held.m[1]);
      held.m = t.m;
      return;
    }
    if (e.pointerId !== held.id) return;
    e.stopImmediatePropagation();
    const at = spot(e.clientX, e.clientY);
    pan(at[0] - held.at[0], at[1] - held.at[1]);
    held.at = at;
  };
  const onUp = (e) => {
    if (!e.isTrusted) return;
    on.delete(e.pointerId);
    if (!held) return;
    if (held.two ? on.size < 2 : e.pointerId === held.id) {
      held = null;
      stage.classList.remove('is-panning');
      history.record();
    }
  };
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('pointerdown', onDown, true);
  stage.addEventListener('pointermove', onMove, true);
  stage.addEventListener('pointerup', onUp, true);
  stage.addEventListener('pointercancel', onUp, true);
  stage.classList.add('can-zoom');
  if (drag) stage.classList.add('can-move');
  const offLang = onLangChange(words);
  return { el, paint, destroy: () => (offLang(), clearTimeout(still), el.remove()) };
}
