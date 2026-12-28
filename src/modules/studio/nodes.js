// A tela dos Nós: os mesmos efeitos da lista, como caixas ligadas por fios.
// Fio creme leva a imagem; fio vermelho leva o mapa, que manda num controle.
import { FX } from './effects.js';
import { canMod } from './modulate.js';
import { IN, rowOf, inputOf, mapOf, outOf, freeze, tidy, link, unlink, control, controlled, splice, places, isSecond, isBorn, branched, IDEAS } from './links.js';

const W = 132;
const STEP = [196, 138];
const mk = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (tag === 'button') e.type = 'button';
  if (text) e.textContent = text;
  return e;
};
const div2 = (...kids) => {
  const e = mk('div', 'nd-top');
  e.append(...kids);
  return e;
};
const wire = ([ax, ay], [bx, by]) => {
  const g = bx - ax > 40 ? 16 : 24;
  return `M${ax} ${ay}H${ax + g}L${bx - g} ${by}H${bx}`;
};

export function createNodes(K) {
  const { S, tl, nm } = K;
  const el = mk('div', 'ph-nodes');
  const view = { x: 0, y: 0, z: 1, set: false };
  let chosen = null; // IN, ou null: vale o efeito aberto
  let armed = null; // um fio que saiu daqui e espera onde chegar
  let refocus = false;
  let many = 0; // quantas caixas havia: mudou, o quadro se encaixa de novo
  const row = () => rowOf(S.stack, S.layers);
  const picked = () => (chosen === IN ? IN : K.openFx() && row().includes(K.openFx()) ? K.openFx() : row().at(-1) || IN);
  const settle = (list) => {
    const own = tidy(list);
    S.stack = [...S.stack.filter((f) => !list.includes(f) && !row().includes(f)), ...own];
  };
  // toda mudança de fio passa por aqui
  function edit(fn) {
    const list = row();
    freeze(list);
    const out = fn(list);
    if (out === false) {
      settle(list);
      K.toast(tl('ndLoop'));
      return K.rebuild();
    }
    settle(Array.isArray(out) ? out : list);
    K.done();
  }
  const pick = (f) => {
    chosen = f === IN ? IN : null;
    if (f !== IN) K.setOpenFx(f);
    refocus = true;
    K.rebuild();
  };

  function build() {
    const list = row();
    if (many !== list.length) ((many = list.length), (view.set = false));
    const spot = places(list);
    const th = Math.round(Math.min(84, Math.max(50, W / Math.max(0.6, K.ratio()))));
    const H = th + 28;
    const pos = list.map((f, i) => f.xy || [spot[i][0] * STEP[0], spot[i][1] * Math.max(STEP[1], H + 26)]);
    const outAt = outOf(list);
    const from = outAt < 0 ? [0, 0] : pos[outAt];
    const outPos = [Math.max(0, ...pos.map((p) => p[0])) + STEP[0], from[1]];
    const now = picked();
    const place = (i) => (i < 0 ? [0, 0] : pos[i]);
    const outPort = (i) => [place(i)[0] + W, place(i)[1] + 14];
    const inPort = (i, port) => [pos[i][0], pos[i][1] + (port === 'i' ? 14 : H - 16)];
    const typed = (fn) => (e) => (e.stopPropagation(), fn(e));

    el.replaceChildren();
    const board = mk('div', 'nd-board');
    const world = mk('div', 'nd-world');
    const wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wires.setAttribute('class', 'nd-wires');
    wires.setAttribute('aria-hidden', 'true');
    world.append(wires);
    const paths = [];
    const addPath = (cls) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('class', cls);
      wires.append(p);
      return p;
    };
    const drawWires = () => paths.forEach(({ p, a, b }) => p.setAttribute('d', wire(a(), b())));
    list.forEach((f, i) => {
      const a = inputOf(list, i);
      const b = mapOf(list, i);
      if (!isBorn(f)) paths.push({ p: addPath('nd-wire'), a: () => outPort(a), b: () => inPort(i, 'i'), to: f, from: a });
      if (b !== null) paths.push({ p: addPath('nd-wire' + (isSecond(f) ? '' : ' is-map')), a: () => outPort(b), b: () => inPort(i, 'j') });
    });
    const end = { p: addPath('nd-wire is-end'), a: () => outPort(outAt), b: () => [outPos[0], outPos[1] + 14] };
    paths.push(end);
    const loose = addPath('nd-wire is-loose');

    const xy = (e) => {
      const r = board.getBoundingClientRect();
      return [(e.clientX - r.left - view.x) / view.z, (e.clientY - r.top - view.y) / view.z];
    };
    const show = () => {
      world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
      board.style.backgroundPosition = `${view.x}px ${view.y}px`;
      board.style.backgroundSize = `${24 * view.z}px ${24 * view.z}px`;
    };
    function fit() {
      const all = [[0, 0], ...pos, outPos];
      const [w, h] = [board.clientWidth, board.clientHeight];
      if (!w || !h) return;
      const x0 = Math.min(...all.map((p) => p[0]));
      const y0 = Math.min(...all.map((p) => p[1]));
      const bw = Math.max(...all.map((p) => p[0])) + W - x0;
      const bh = Math.max(...all.map((p) => p[1])) + H - y0;
      view.z = Math.min(1, Math.max(K.phone() ? 0.72 : 0.5, Math.min((w - 48) / bw, (h - 28) / bh)));
      view.x = Math.max(24, (w - bw * view.z) / 2) - x0 * view.z;
      // não coube: a caixa escolhida fica no meio
      if (bw * view.z > w - 40) view.x = Math.min(24 - x0 * view.z, Math.max(w - 24 - (x0 + bw) * view.z, w / 2 - (place(now === IN ? -1 : list.indexOf(now))[0] + W / 2) * view.z));
      view.y = Math.max(12, (h - bh * view.z) / 2) - y0 * view.z;
      view.set = true;
      show();
    }

    // ---- fios: puxar da bolinha até outra caixa, ou tocar numa e depois na outra ----
    const plug = (src, to, port) => edit(() => (src === to ? undefined : link(list, to, port, src)));
    function pull(e, src, start, lift) {
      if (e.button) return;
      e.stopPropagation();
      e.preventDefault();
      const [sx, sy] = [e.clientX, e.clientY];
      let far = false;
      const move = (v) => {
        far ||= Math.hypot(v.clientX - sx, v.clientY - sy) > 5;
        if (!far) return;
        loose.setAttribute('d', wire(start, xy(v)));
        const t = document.elementFromPoint(v.clientX, v.clientY)?.closest('.nd-box');
        world.querySelectorAll('.is-over').forEach((x) => x !== t && x.classList.remove('is-over'));
        if (t?.dataset.i >= 0) t.classList.add('is-over');
      };
      const up = (v) => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        loose.removeAttribute('d');
        world.querySelectorAll('.is-over').forEach((x) => x.classList.remove('is-over'));
        if (!far || v.type === 'pointercancel') return;
        el.dataset.dragged = '1';
        setTimeout(() => delete el.dataset.dragged);
        const hit = document.elementFromPoint(v.clientX, v.clientY);
        const box = hit?.closest('.nd-box');
        if (box?.dataset.i === 'out') return src === IN ? undefined : edit(() => list.forEach((f) => (f === src ? (f.o = true) : delete f.o)));
        const to = list[box?.dataset.i];
        if (to) {
          const port = isBorn(to) ? 'j' : hit.closest('.nd-port')?.dataset.port || (xy(v)[1] > pos[+box.dataset.i][1] + H / 2 + 6 ? 'j' : 'i');
          if (lift && lift.to === to && lift.port === port) return;
          return edit(() => (lift?.port === 'j' && unlink(lift.to, 'j'), link(list, to, port === 'out' ? 'i' : port, src)));
        }
        // soltou no vazio: o fio que já existia sai; o novo pede um efeito
        if (lift) return edit(() => void unlink(lift.to, lift.port));
        pick(src);
        K.toast(tl('ndPick'));
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    }
    function port(kind, i, label) {
      const b = mk('button', `nd-port is-${kind}`);
      b.dataset.port = kind;
      b.title = label;
      b.setAttribute('aria-label', label);
      const src = i < 0 ? IN : list[i];
      if (kind === 'out') {
        b.classList.toggle('is-armed', armed === src);
        b.addEventListener('pointerdown', (e) => pull(e, src, outPort(i)));
        b.addEventListener('click', typed(() => {
          if (el.dataset.dragged) return;
          armed = armed === src ? null : src;
          K.rebuild();
        }));
        return b;
      }
      const a = kind === 'i' ? inputOf(list, i) : mapOf(list, i);
      b.classList.toggle('is-in', a !== null);
      b.classList.toggle('is-pic', kind === 'j' && isSecond(src));
      if (a !== null) b.addEventListener('pointerdown', (e) => pull(e, a < 0 ? IN : list[a], outPort(a), { to: src, port: kind }));
      b.addEventListener('click', typed(() => {
        if (el.dataset.dragged) return;
        if (!armed) return K.toast(tl('ndFrom'));
        const s = armed;
        armed = null;
        plug(s, src, kind);
      }));
      return b;
    }

    // ---- caixas ----
    function box(i, name, [x, y], thumb) {
      const f = i < 0 ? IN : list[i];
      const b = mk('div', 'nd-box' + (now === f ? ' is-on' : '') + (f !== IN && !f.on ? ' is-off' : '') + (f === IN ? ' is-in' : ''));
      b.dataset.i = i;
      b.style.cssText = `left:${x}px;top:${y}px;width:${W}px;height:${H}px`;
      const head = mk('button', 'nd-name', name);
      head.title = name;
      head.setAttribute('aria-pressed', String(now === f));
      head.addEventListener('click', () => !el.dataset.dragged && pick(f));
      head.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (d && f !== IN) {
          e.preventDefault();
          e.stopPropagation();
          f.xy = [pos[i][0] + d[0] * 24, pos[i][1] + d[1] * 24];
          refocus = true;
          K.done();
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && f !== IN) (e.preventDefault(), e.stopPropagation(), K.cut(f));
      });
      thumb.className = 'nd-thumb';
      b.append(head, thumb, port('out', i, `${name}: ${tl('ndOut')}`));
      if (i >= 0 && !isBorn(f)) b.append(port('i', i, `${name}: ${tl('ndImage')}`));
      if (i >= 0) b.append(port('j', i, `${name}: ${tl(isSecond(f) ? 'ndSecond' : 'ndMap')}`));
      b.addEventListener('pointerdown', (e) => {
        if (e.button || e.target.closest('.nd-port')) return;
        e.stopPropagation();
        const [sx, sy] = [e.clientX, e.clientY];
        const p0 = i < 0 ? null : [...pos[i]];
        let far = false;
        let onWire = null;
        const move = (v) => {
          far ||= Math.hypot(v.clientX - sx, v.clientY - sy) > 5;
          if (!far || !p0) return;
          pos[i] = [Math.round(p0[0] + (v.clientX - sx) / view.z), Math.round(p0[1] + (v.clientY - sy) / view.z)];
          b.style.left = pos[i][0] + 'px';
          b.style.top = pos[i][1] + 'px';
          drawWires();
          // passar por cima de um fio de imagem encaixa a caixa nele
          const [cx, cy] = [pos[i][0] + W / 2, pos[i][1] + 14];
          onWire = paths.find((w) => {
            if (!w.to || w.to === f || w.from === i) return false;
            const [p, q] = [w.a(), w.b()];
            const k = (cx - p[0]) / (q[0] - p[0]);
            return k > 0.1 && k < 0.9 && Math.abs(p[1] + (q[1] - p[1]) * k - cy) < 22;
          });
          paths.forEach((w) => w.p.classList.toggle('is-hot', w === onWire));
        };
        const up = () => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          if (!far || !p0) return;
          el.dataset.dragged = '1';
          setTimeout(() => delete el.dataset.dragged);
          list.forEach((g, k) => (g.xy = [...pos[k]].map(Math.round)));
          if (onWire) return edit(() => splice(list, f, onWire.to));
          K.done();
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      });
      if (thumb.onclick === null) thumb.onclick = () => !el.dataset.dragged && pick(f);
      return b;
    }
    const size = [W * 2, th * 2];
    const upTo = (i) => list.slice(0, i + 1).map((f, k) => ({ ...f, o: k === i }));
    const look = () => JSON.stringify([S.layers, S.center, S.grid]);
    world.append(box(-1, tl('ndIn'), [0, 0], K.thumb(() => 'nd:in' + look(), ...size, () => ({ stack: [], unit: 0.42 }))));
    list.forEach((f, i) => {
      world.append(box(i, nm(FX[f.id].n), pos[i], K.thumb(() => 'nd:' + JSON.stringify(upTo(i)) + look(), ...size, () => ({ stack: upTo(i), unit: 0.42 }))));
    });
    const out = mk('div', 'nd-box is-end', tl('ndEnd'));
    out.dataset.i = 'out';
    out.style.cssText = `left:${outPos[0]}px;top:${outPos[1]}px`;
    world.append(out);
    board.append(world);

    // ---- andar e aproximar ----
    const touches = new Map();
    board.addEventListener('pointerdown', (e) => {
      if (e.button > 1) return;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      board.setPointerCapture(e.pointerId);
    });
    board.addEventListener('pointermove', (e) => {
      const was = touches.get(e.pointerId);
      if (!was) return;
      const other = [...touches].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const d = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
        near(d([e.clientX, e.clientY]) / d(was), [(e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2]);
      } else ((view.x += e.clientX - was[0]), (view.y += e.clientY - was[1]), show());
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    });
    for (const n of ['pointerup', 'pointercancel']) board.addEventListener(n, (e) => touches.delete(e.pointerId));
    function near(k, [cx, cy]) {
      const r = board.getBoundingClientRect();
      const z = Math.min(2, Math.max(0.3, view.z * k));
      const [px, py] = [cx - r.left, cy - r.top];
      view.x = px - ((px - view.x) * z) / view.z;
      view.y = py - ((py - view.y) * z) / view.z;
      view.z = z;
      show();
    }
    board.addEventListener('wheel', (e) => (e.preventDefault(), e.stopPropagation(), near(Math.exp(-e.deltaY * 0.0014), [e.clientX, e.clientY])), { passive: false });

    // ---- barra ----
    const bar = mk('div', 'nd-bar');
    bar.append(
      K.select({
        label: tl('ndIdeas'),
        options: [{ value: '', label: tl('ndIdea') }, ...IDEAS.map(([n], i) => ({ value: String(i), label: nm(n) }))],
        value: '',
        onChange: (v) => {
          if (v === '') return;
          S.stack = [...S.stack.filter((f) => !list.includes(f)), ...IDEAS[+v][1]()];
          chosen = null;
          view.set = false;
          K.setOpenFx(row()[outOf(row())]);
          K.done();
        },
      })
    );
    const act = (text, fn, cls = '') => {
      const b = mk('button', 'nd-act ' + cls, text);
      b.addEventListener('click', fn);
      return b;
    };
    if (now !== IN && mapOf(list, list.indexOf(now)) !== null && !isSecond(now)) {
      const cur = controlled(now);
      bar.append(
        K.select({
          label: tl('ndRules'),
          options: [{ value: '', label: tl('ndWhere') }, ...FX[now.id].p.filter((p) => canMod(p) && K.visible(now, p)).map((p) => ({ value: p.k, label: nm(p.n) }))],
          value: cur ?? '',
          onChange: (v) => (control(now, v), K.done()),
        })
      );
    }
    const tools = mk('div', 'nd-tools');
    if (list.length) tools.append(act(tl('ndJoin'), () => K.add('join')));
    if (now !== IN && list.indexOf(now) !== outAt) tools.append(act(tl('ndSee'), () => edit(() => list.forEach((f) => (f === now ? (f.o = true) : delete f.o)))));
    if (now !== IN && K.phone()) tools.append(act(tl('ndTune'), K.close, 'is-main'));
    if (now !== IN) tools.append(K.iconBtn(now.on ? 'eye' : 'hide', tl('on'), () => ((now.on = !now.on), K.done())), K.iconBtn('trash', tl('remove'), () => K.cut(now)));
    tools.append(
      K.iconBtn('grid', tl('ndTidy'), () => (list.forEach((f) => delete f.xy), (view.set = false), K.done())),
      K.iconBtn('fit', tl('vFit'), fit)
    );
    bar.append(tools);
    const shut = K.iconBtn('close', tl('ndClose'), K.close, 'nd-shut');
    const tip = mk('p', 'nd-tip', tl(armed ? 'ndTo' : 'ndTip'));
    tip.setAttribute('role', 'status');
    el.append(div2(bar, ...(K.phone() ? [act(tl('addFx'), K.more), shut] : [shut])), board, tip);
    drawWires();
    if (view.set) show();
    requestAnimationFrame(() => {
      if (!view.set) fit();
      if (refocus) el.querySelector('.nd-box.is-on .nd-name')?.focus({ preventScroll: true });
      refocus = false;
    });
    return el;
  }
  return { el, build, picked, branched: () => branched(row()), refit: () => (view.set = false), pickIn: (v) => (chosen = v ? IN : null) };
}
