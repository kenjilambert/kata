// A ruler e as guides por cima da peça. As guides são da peça (S.gd, em fração
// da folha); a ruler e o jeito delas são da pessoa (prefs.js).
import { toUnit, showUnit, rulerStep, fromUnit } from './prefs.js';

const T = 22; // a grossura da ruler
export function createRulers({ stage, wrap, S, P, tl, div, size, commit, can, snapTo, done }) {
  const make = (axis) => {
    const c = document.createElement('canvas');
    c.className = 'ph-rule is-' + axis;
    c.dataset.cur = 'size';
    c.dataset.deg = axis === 'x' ? '90' : '0';
    c.title = tl('rlTip');
    c.addEventListener('pointerdown', (e) => pull(e, axis === 'x' ? 'y' : 'x', -1));
    return c;
  };
  const [top, left] = [make('x'), make('y')];
  const corner = div('ph-rule-c');
  const lines = div('ph-guides');
  const tag = div('ph-hud');
  tag.hidden = true;
  stage.append(lines, top, left, corner, tag);
  let mouse = null;

  function geo() {
    const s = stage.getBoundingClientRect();
    const r = wrap.getBoundingClientRect();
    return { x: r.left - s.left - stage.clientLeft, y: r.top - s.top - stage.clientTop, w: r.width, h: r.height, W: stage.clientWidth, H: stage.clientHeight };
  }
  function drawRuler(c, axis, g) {
    const long = axis === 'x' ? g.W : g.H;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = axis === 'x' ? [long, T] : [T, long];
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) (c.width = Math.round(w * dpr)), (c.height = Math.round(h * dpr));
    const q = c.getContext('2d');
    const css = getComputedStyle(stage);
    const ink = (n) => css.getPropertyValue(n).trim();
    q.setTransform(dpr, 0, 0, dpr, 0, 0);
    q.globalAlpha = 1; // sem isto o fundo sai meio transparente e os números de antes ficam por baixo
    q.fillStyle = ink('--bg');
    q.fillRect(0, 0, w, h);
    const [from, len] = axis === 'x' ? [g.x, g.w] : [g.y, g.h];
    // o pedaço que é a peça fica mais claro
    q.fillStyle = ink('--border');
    axis === 'x' ? q.fillRect(from, 0, len, T) : q.fillRect(0, from, T, len);
    const total = toUnit(1, size()[axis === 'x' ? 0 : 1], P);
    const per = len / total;
    const step = rulerStep(per);
    const small = step / (String(step).replace(/[0.]/g, '')[0] === '2' ? 4 : 5);
    q.fillStyle = ink('--text');
    q.font = '10px ' + (css.fontFamily || 'sans-serif');
    q.textBaseline = 'top';
    const first = Math.floor((T - from) / per / small);
    const last = Math.ceil((long - from) / per / small);
    for (let i = first; i <= last && last - first < 4000; i++) {
      const at = Math.round(from + i * small * per) + 0.5;
      const big = Math.abs((i * small) / step - Math.round((i * small) / step)) < 1e-6;
      const tall = big ? T : 6;
      q.globalAlpha = big ? 0.75 : 0.45;
      axis === 'x' ? q.fillRect(at - 0.5, T - tall, 1, tall) : q.fillRect(T - tall, at - 0.5, tall, 1);
      if (!big) continue;
      const word = String(Math.round(i * small * 1000) / 1000);
      q.globalAlpha = 1;
      if (axis === 'x') q.fillText(word, at + 3, 3);
      else {
        q.save();
        q.translate(3, at + 3);
        q.rotate(-Math.PI / 2);
        q.textAlign = 'right';
        q.fillText(word, 0, 0);
        q.restore();
      }
    }
    // onde o mouse está
    if (mouse) {
      q.fillStyle = ink('--accent');
      const m = Math.round(axis === 'x' ? mouse[0] : mouse[1]);
      axis === 'x' ? q.fillRect(m, 0, 1.5, T) : q.fillRect(0, m, T, 1.5);
    }
  }
  let key = '';
  function paint(force) {
    const g = geo();
    const on = P.ruler && can();
    stage.classList.toggle('has-ruler', on);
    top.hidden = left.hidden = corner.hidden = !on;
    if (on) (drawRuler(top, 'x', g), drawRuler(left, 'y', g), (corner.textContent = P.unit));
    const all = S.gd && P.guides && can() ? S.gd : { x: [], y: [] };
    lines.hidden = !(all.x.length || all.y.length);
    lines.dataset.ink = P.ink;
    lines.classList.toggle('is-dash', P.dash);
    lines.classList.toggle('is-lock', P.lock || S.drag !== 'photo');
    lines.style.setProperty('--gt', P.thick + 'px');
    const now = JSON.stringify(all);
    if (force || key !== now) {
      key = now;
      lines.replaceChildren(...['x', 'y'].flatMap((axis) => all[axis].map((v, i) => lineOf(axis, v, i))));
    }
    for (const el of lines.children) {
      const v = +el.dataset.v;
      el.style.transform = el.dataset.axis === 'x' ? `translateX(${g.x + v * g.w}px)` : `translateY(${g.y + v * g.h}px)`;
    }
  }
  function lineOf(axis, v, i) {
    const el = div('ph-gl is-' + axis);
    el.dataset.axis = axis;
    el.dataset.v = v;
    el.dataset.cur = 'size';
    el.dataset.deg = axis === 'x' ? '0' : '90';
    el.tabIndex = -1;
    el.addEventListener('pointerdown', (e) => pull(e, axis, i));
    el.addEventListener('dblclick', () => typeAt(axis, i));
    el.addEventListener('keydown', (e) => {
      const d = (axis === 'x' ? { ArrowLeft: -1, ArrowRight: 1 } : { ArrowUp: -1, ArrowDown: 1 })[e.key];
      if (e.key === 'Delete' || e.key === 'Backspace') put(axis, i, null);
      else if (d) put(axis, i, v + (d * P.nudge * (e.shiftKey ? P.big : 1)) / (axis === 'x' ? wrap.offsetWidth : wrap.offsetHeight));
      else return;
      e.preventDefault();
      e.stopPropagation();
      commit();
      lines.querySelectorAll('.is-' + axis)[i]?.focus();
    });
    return el;
  }
  function put(axis, i, v) {
    const gd = (S.gd ||= { x: [], y: [] });
    if (v == null) gd[axis].splice(i, 1);
    else if (i < 0) gd[axis].push(v);
    else gd[axis][i] = v;
    if (!gd.x.length && !gd.y.length) S.gd = null;
  }
  // puxa da ruler (i = -1) ou muda uma que já existe; soltar na ruler apaga
  function pull(e, axis, i) {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    const was = S.gd && structuredClone(S.gd);
    if (i < 0 && P.guides === false) done('guides', true);
    const el = e.currentTarget;
    el.focus?.({ preventScroll: true });
    let at = i;
    let out = i < 0;
    let far = false;
    const go = (v) => {
      far ||= Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) > 3;
      if (!far) return;
      const s = stage.getBoundingClientRect();
      const g = geo();
      const [px, py] = [v.clientX - s.left - stage.clientLeft, v.clientY - s.top - stage.clientTop];
      mouse = [px, py];
      const p = axis === 'x' ? px : py;
      const edge = P.ruler ? T : 0;
      out = p < edge || p > (axis === 'x' ? g.W : g.H);
      let f = axis === 'x' ? (px - g.x) / g.w : (py - g.y) / g.h;
      if (!v.altKey) f = snapTo(axis, f, (axis === 'x' ? g.w : g.h), at);
      if (at < 0) (put(axis, -1, f), (at = S.gd[axis].length - 1));
      else put(axis, at, f);
      paint(true);
      lines.querySelectorAll('.is-' + axis)[at]?.classList.add('is-on');
      say(out && i >= 0 ? tl('rlDrop') : `${showUnit(f, size()[axis === 'x' ? 0 : 1], P)} ${P.unit}`, px, py);
    };
    const end = (v) => {
      removeEventListener('pointermove', go, true);
      removeEventListener('pointerup', end, true);
      removeEventListener('pointercancel', end, true);
      removeEventListener('keydown', esc, true);
      say('');
      // clique parado não refaz as linhas: senão os dois cliques e as setas perdem a guide
      if (!far && v?.type === 'pointerup') return;
      if (v?.type !== 'pointerup') S.gd = was;
      else if (out && at >= 0 && far) put(axis, at, null);
      paint(true);
      if (far) commit();
      if (!out && at >= 0 && v?.type === 'pointerup') lines.querySelectorAll('.is-' + axis)[at]?.focus({ preventScroll: true });
    };
    const esc = (v) => v.key === 'Escape' && (v.preventDefault(), v.stopImmediatePropagation(), end());
    addEventListener('pointermove', go, true);
    addEventListener('pointerup', end, true);
    addEventListener('pointercancel', end, true);
    addEventListener('keydown', esc, true);
  }
  // dois cliques: o lugar exato
  function typeAt(axis, i) {
    const v = S.gd?.[axis][i];
    if (v == null || P.lock) return;
    const g = geo();
    const box = document.createElement('input');
    box.className = 'ph-gl-in';
    box.value = showUnit(v, size()[axis === 'x' ? 0 : 1], P);
    box.setAttribute('aria-label', `${tl('rlAt')} (${P.unit})`);
    box.style.left = Math.min(g.W - 90, axis === 'x' ? g.x + v * g.w + 6 : g.x + g.w / 2 - 40) + 'px';
    box.style.top = Math.max(26, axis === 'y' ? g.y + v * g.h + 6 : g.y + 12) + 'px';
    stage.append(box);
    box.focus();
    box.select();
    let over = false;
    const end = (ok) => {
      if (over) return;
      over = true;
      const n = parseFloat(box.value.replace(',', '.'));
      box.remove();
      if (ok && Number.isFinite(n)) (put(axis, i, fromUnit(n, size()[axis === 'x' ? 0 : 1], P)), commit());
      paint(true);
    };
    box.addEventListener('keydown', (e) => (e.stopPropagation(), e.key === 'Enter' ? end(true) : e.key === 'Escape' && end(false)));
    box.addEventListener('blur', () => end(true));
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
  }
  /** A etiqueta com a medida, do lado do mouse. Vazia: some. */
  function say(text, x, y) {
    tag.hidden = !text || !P.hud;
    if (tag.hidden) return;
    tag.textContent = text;
    tag.style.transform = `translate(${Math.min(stage.clientWidth - tag.offsetWidth - 6, x + 18)}px, ${Math.min(stage.clientHeight - tag.offsetHeight - 6, y + 18)}px)`;
  }
  let raf = 0;
  stage.addEventListener('pointermove', (e) => {
    if (!P.ruler || !can()) return;
    const s = stage.getBoundingClientRect();
    mouse = [e.clientX - s.left - stage.clientLeft, e.clientY - s.top - stage.clientTop];
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      const g = geo();
      drawRuler(top, 'x', g);
      drawRuler(left, 'y', g);
    });
  });
  const rename = () => [top, left].forEach((c) => (c.title = tl('rlTip')));
  return { paint, say, rename, clear: () => ((S.gd = null), paint(true), commit()) };
}
