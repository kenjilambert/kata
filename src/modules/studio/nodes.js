// A tela dos Nós: os mesmos efeitos da lista, como caixas ligadas por fios. A
// caixa se basta: tem todos os controles do efeito, e cada controle tem uma
// entrada. Fio creme leva imagem; fio vermelho leva um mapa, que manda num
// controle (branco vale o que está nele, preto vale zero).
import { FX, GROUPS, MAX_STACK, makeFx, paramIndex, hasCenter, WHERE } from './effects.js';
import { createSlider } from '../../ui/controls/slider.js';
import { MASK, IN, rowOf, inputOf, secondOf, mapsOf, outOf, freeze, tidy, link, unlink, loops, grow, splice, dupe, places, startOf, canLink, isSecond, isBorn, branched, IDEAS } from './links.js';

const SHORT = 7; // quantos controles a caixa mostra antes de "Mais"
const mk = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (tag === 'button') e.type = 'button';
  if (text) e.textContent = text;
  return e;
};
const box2 = (cls, ...kids) => {
  const e = mk('div', cls);
  e.append(...kids.filter(Boolean));
  return e;
};
const plainWord = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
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
  let team = new Set(); // caixas escolhidas juntas, com Shift
  let pop = null; // o que está aberto por cima do quadro
  let last = null; // o quadro montado: lugares e medidas
  let mouse = null; // onde o mouse está, pra abrir o menu ali
  const row = () => rowOf(S.stack, S.layers);
  const picked = () => (chosen === IN ? IN : K.openFx() && row().includes(K.openFx()) ? K.openFx() : row().at(-1) || IN);
  const chosenAll = () => {
    const list = row();
    const many = [...team].filter((f) => list.includes(f));
    return many.length ? many : picked() === IN ? [] : [picked()];
  };
  const settle = (list) => {
    const own = tidy(list);
    S.stack = [...S.stack.filter((f) => !list.includes(f) && !row().includes(f)), ...own];
  };
  // toda mudança de fio passa por aqui. fn devolve a lista nova, ou o que deu errado
  function edit(fn) {
    const list = row();
    freeze(list);
    const out = fn(list);
    settle(Array.isArray(out) ? out : list);
    if (out === false || out === 'many') {
      K.toast(tl(out === 'many' ? 'ndMany' : 'ndLoop'));
      return K.rebuild();
    }
    K.done();
  }
  const mark = (f) => {
    chosen = f === IN ? IN : null;
    if (f !== IN) K.setOpenFx(f);
    paintPick();
  };
  function paintPick() {
    const now = picked();
    el.querySelectorAll('.nd-box[data-i]').forEach((b) => {
      const f = b.dataset.i === 'out' ? null : +b.dataset.i < 0 ? IN : last?.list[b.dataset.i];
      const on = f && (now === f || team.has(f));
      b.classList.toggle('is-on', !!on);
      b.querySelector('.nd-name')?.setAttribute('aria-pressed', String(!!on));
    });
    el.querySelectorAll('.nd-need').forEach((b) => (b.disabled = now === IN));
  }
  const pick = (f, add) => {
    if (add && f !== IN) team.has(f) ? team.delete(f) : (team.size || picked() === IN || team.add(picked()), team.add(f));
    else team.clear();
    mark(f);
    if (K.phone()) ((refocus = true), K.rebuild());
  };
  const isShut = (f) => (K.phone() ? f !== picked() : f.cl === 1);

  // ---- o que cada caixa mostra ----
  function rowsOf(list, i) {
    const f = list[i];
    const def = FX[f.id];
    const phone = K.phone();
    const [hs, hr] = phone ? [50, 42] : [38, 28];
    const maps = mapsOf(list, i);
    const rows = [];
    if (isSecond(f)) rows.push({ port: 'j', kind: 'pic', h: hr });
    if (def.lut || def.data || def.pic || def.id === 'formula' || def.path || def.ui === 'curve' || hasCenter(f.id)) {
      const [k, word] = def.pic ? ['extra', f.lu ? f.ln || tl('picOther') : tl('picOpen')] : def.lut ? ['extra', f.lu ? f.ln || tl('lutOther') : tl('lutOpen')] : ['extra', tl(def.ui === 'curve' ? 'ndCurve' : def.data ? 'ndFile' : def.id === 'formula' ? 'ndFormula' : def.path ? 'ndPath' : 'ndCenter')];
      if (def.pic || def.lut || def.data || def.id === 'formula' || def.path || def.ui === 'curve') rows.push({ kind: k, word, h: hr });
      else if (f.cl === 2) rows.push({ kind: k, word, h: hr, late: true });
    }
    const all = def.ui === 'curve' ? [] : def.p.filter((p) => K.visible(f, p));
    const first = all.filter((p) => !p.fin).slice(0, SHORT);
    const show = f.cl === 2 ? all : all.filter((p) => first.includes(p) || Object.hasOwn(maps, p.k));
    if (def.stops) rows.push({ kind: 'ramp', h: phone ? 40 : 30 });
    for (const p of show) rows.push({ p, kind: p.t, port: canLink(f, p) ? 'm:' + p.k : '', h: p.t === 'r' || p.t === 'n' ? hs : hr });
    rows.push({ kind: 'where', port: 'm:' + MASK, h: hr });
    const rest = all.length - show.length;
    if (rest > 0 || f.cl === 2) rows.push({ kind: 'more', rest, h: hr });
    return rows;
  }
  function measure() {
    const list = row();
    const phone = K.phone();
    const W = phone ? 236 : 220;
    const HEAD = phone ? 42 : 30;
    const th = Math.round(Math.min(phone ? 84 : 110, Math.max(56, W / Math.max(0.6, K.ratio()))));
    const boxes = list.map((f, i) => {
      const rows = isShut(f) ? [] : rowsOf(list, i);
      let y = HEAD + (isShut(f) ? 0 : th + 4);
      const ports = {};
      for (const r of rows) {
        if (r.port) ports[r.port] = y + r.h / 2;
        r.y = y;
        y += r.h;
      }
      return { rows, ports, h: y + (rows.length ? 6 : 0) };
    });
    // lugares: o que a pessoa pôs à mão, ou a arrumação de sempre
    const spot = places(list);
    const top = {};
    const low = HEAD + th + 40; // o fio reto da saída passa em cima, livre
    const auto = [];
    [...list.keys()].sort((a, b) => spot[a][1] - spot[b][1]).forEach((i) => {
      const [c, l] = spot[i];
      const y = l === 0 ? 0 : Math.max(top[c] ?? 0, low);
      auto[i] = [c * (W + 68), y];
      top[c] = Math.max(top[c] ?? 0, y + boxes[i].h + 26);
    });
    const pos = list.map((f, i) => (f.xy ? [...f.xy] : auto[i]));
    return { list, W, HEAD, th, boxes, pos, inH: HEAD + th };
  }

  function build() {
    const M = (last = measure());
    const { list, W, HEAD, th, boxes, pos } = M;
    team = new Set([...team].filter((f) => list.includes(f)));
    const outAt = outOf(list);
    const place = (i) => (i < 0 ? [0, 0] : pos[i]);
    const outPos = (M.outPos = [Math.max(0, ...pos.map((p) => p[0])) + W + 68, place(outAt)[1]]);
    const now = picked();
    const outPort = (i) => [place(i)[0] + W, place(i)[1] + HEAD / 2];
    const inPort = (i, port) => [pos[i][0], pos[i][1] + (boxes[i].ports[port] ?? HEAD / 2)];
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
      const b = secondOf(list, i);
      if (!isBorn(f)) paths.push({ p: addPath('nd-wire'), a: () => outPort(a), b: () => inPort(i, 'i'), to: f, from: a });
      if (b !== null) paths.push({ p: addPath('nd-wire'), a: () => outPort(b), b: () => inPort(i, 'j') });
      for (const [k, m] of Object.entries(mapsOf(list, i))) paths.push({ p: addPath('nd-wire is-map'), a: () => outPort(m), b: () => inPort(i, 'm:' + k) });
    });
    paths.push({ p: addPath('nd-wire is-end'), a: () => outPort(outAt), b: () => [outPos[0], outPos[1] + 14] });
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
      const all = [[0, 0, M.inH], ...pos.map((p, i) => [...p, boxes[i].h]), [...outPos, 28]];
      const [w, h] = [board.clientWidth, board.clientHeight];
      if (!w || !h) return;
      const x0 = Math.min(...all.map((p) => p[0]));
      const y0 = Math.min(...all.map((p) => p[1]));
      const bw = Math.max(...all.map((p) => p[0])) + 84 - x0;
      const bh = Math.max(...all.map((p) => p[1] + p[2])) - y0;
      view.z = Math.min(1, Math.max(K.phone() ? 0.8 : 0.62, Math.min((w - 40) / bw, (h - 28) / bh)));
      view.x = Math.max(20, (w - bw * view.z) / 2) - x0 * view.z;
      const at = place(now === IN ? -1 : list.indexOf(now));
      // não coube: a caixa escolhida fica no meio
      if (bw * view.z > w - 40) view.x = Math.min(20 - x0 * view.z, Math.max(w - 20 - (x0 + bw) * view.z, w / 2 - (at[0] + W / 2) * view.z));
      view.y = Math.max(14, (h - bh * view.z) / 2) - y0 * view.z;
      if (bh * view.z > h - 28) view.y = Math.min(14 - y0 * view.z, 14 - at[1] * view.z);
      view.set = true;
      show();
    }
    M.fit = fit;
    M.xy = xy;
    M.board = board;

    // ---- fios: puxar da bolinha até outra caixa, ou tocar numa e depois na outra ----
    const plug = (src, to, port) => edit(() => (src === to ? undefined : link(list, to, port, src)));
    const portAt = (e, src) => {
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const b = hit?.closest('.nd-box');
      if (!b || !el.contains(b)) return {};
      if (b.dataset.i === 'out') return { out: true, b };
      if (+b.dataset.i < 0) return { b, from: IN };
      const to = list[b.dataset.i];
      const port = hit.closest('[data-port]')?.dataset.port;
      return { b, to, from: to, row: hit.closest('.nd-row[data-port]'), port: port && port !== 'out' ? port : isBorn(to) || (src && src !== IN && src !== to && isBorn(src) && !isSecond(to) && !isBorn(to) && FX[src.id].id === 'map') ? 'm:' + startOf(to) : 'i' };
    };
    function follow(e, start, back, done) {
      if (e.button) return;
      e.stopPropagation();
      e.preventDefault();
      const [sx, sy] = [e.clientX, e.clientY];
      let far = false;
      const clear = () => world.querySelectorAll('.is-over').forEach((x) => x.classList.remove('is-over'));
      const move = (v) => {
        far ||= Math.hypot(v.clientX - sx, v.clientY - sy) > 5;
        if (!far) return;
        loose.setAttribute('d', back ? wire(xy(v), start) : wire(start, xy(v)));
        clear();
        const t = portAt(v);
        (back ? t.b : t.row || t.b)?.classList.add('is-over');
      };
      const up = (v) => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        clear();
        if (v.type === 'pointercancel' || !far) return loose.removeAttribute('d');
        el.dataset.dragged = '1';
        setTimeout(() => delete el.dataset.dragged);
        if (!done(v)) loose.removeAttribute('d');
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    }
    // da saída (ou de uma entrada já ligada, que solta o fio) pra uma entrada
    const pull = (e, src, start, lift) =>
      follow(e, start, false, (v) => {
        const t = portAt(v, src);
        if (t.out) return src === IN ? undefined : edit(() => list.forEach((f) => (f === src ? (f.o = true) : delete f.o)));
        if (t.to) {
          if (lift && lift.to === t.to && lift.port === t.port) return;
          return edit(() => {
            if (loops(list, t.to, src)) return false;
            if (lift && lift.port !== 'i') unlink(lift.to, lift.port);
            return link(list, t.to, t.port, src);
          });
        }
        if (t.b) return;
        // soltou no vazio: o fio que já existia sai; o novo pede um efeito
        if (lift) return edit(() => void unlink(lift.to, lift.port));
        openAdd({ at: xy(v), src }, v);
        return true;
      });
    // de uma entrada vazia pra trás, até quem vai alimentar
    const pullBack = (e, to, port) =>
      follow(e, inPort(list.indexOf(to), port), true, (v) => {
        const t = portAt(v);
        if (t.from) return t.from === to ? undefined : plug(t.from, to, port);
        if (t.b) return;
        openAdd({ at: xy(v), to, port }, v);
        return true;
      });
    function port(kind, i, label) {
      const b = mk('button', `nd-port ${kind === 'out' ? 'is-out' : kind === 'i' || kind === 'j' ? 'is-pic' : 'is-map'}`);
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
          el.querySelectorAll('.nd-port.is-armed').forEach((x) => x.classList.remove('is-armed'));
          b.classList.toggle('is-armed', armed === src);
          tip.textContent = tl(armed ? 'ndTo' : 'ndTip');
        }));
        return b;
      }
      const a = kind === 'i' ? inputOf(list, i) : kind === 'j' ? secondOf(list, i) : (mapsOf(list, i)[kind.slice(2)] ?? null);
      b.classList.toggle('is-in', a !== null);
      b.addEventListener('pointerdown', (e) => (a === null ? pullBack(e, src, kind) : pull(e, a < 0 ? IN : list[a], outPort(a), { to: src, port: kind })));
      b.addEventListener('click', typed(() => {
        if (el.dataset.dragged) return;
        if (armed) {
          const s = armed;
          armed = null;
          return plug(s, src, kind);
        }
        if (K.phone() && a !== null && kind !== 'i') return edit(() => void unlink(src, kind));
        if (K.phone()) return openAdd({ at: [pos[i][0] - W - 60, pos[i][1]], to: src, port: kind });
        K.toast(tl('ndFrom'));
      }));
      return b;
    }

    // ---- os controles dentro da caixa ----
    function setVal(f, k, v, loud) {
      const before = FX[f.id].p.map((q) => K.visible(f, q)).join();
      f.v[k] = v;
      K.touched();
      if (before !== FX[f.id].p.map((q) => K.visible(f, q)).join()) loud ? K.rebuild() : K.whenLoose();
    }
    const openPop = (what, e) => {
      const r = (e.currentTarget || e.target).getBoundingClientRect();
      const o = el.getBoundingClientRect();
      const same = pop && pop.kind === what.kind && pop.f === what.f && pop.k === what.k;
      pop = same ? null : { ...what, x: r.left - o.left, y: r.bottom - o.top + 4, up: r.top - o.top - 4 };
      paintPop();
    };
    function line(name, value, onClick) {
      const b = mk('button', 'nd-line');
      b.append(mk('span', 'nd-word', name), mk('b', '', value));
      b.addEventListener('click', (e) => !el.dataset.dragged && onClick(e));
      return b;
    }
    function rowEl(i, r) {
      const f = list[i];
      const { p } = r;
      const e = mk('div', 'nd-row is-' + r.kind);
      e.style.top = r.y + 'px';
      e.style.height = r.h + 'px';
      if (r.port) {
        e.dataset.port = r.port;
        const word = p ? nm(p.n) : tl(r.kind === 'pic' ? 'ndSecond' : 'ndWhere');
        const linked = r.port === 'j' ? secondOf(list, i) !== null : Object.hasOwn(mapsOf(list, i), r.port.slice(2));
        e.classList.toggle('is-linked', linked);
        e.append(port(r.port, i, `${word}: ${tl(r.kind === 'pic' ? 'ndImage' : 'ndMap')}`));
      }
      if (r.kind === 'pic') e.append(mk('span', 'nd-word', tl('ndSecond')));
      else if (r.kind === 'extra') e.append(line(r.word, '', (v) => openPop({ kind: 'extra', f }, v)));
      else if (r.kind === 'where') {
        const extra = [f.w ? nm(WHERE[f.w]) : '', f.b ? nm(K.blends[f.b]) : '', f.m < 100 ? `${f.m}%` : ''].filter(Boolean).join(', ');
        e.append(line(tl('ndWhere'), extra || tl('ndAll'), (v) => openPop({ kind: 'where', f }, v)));
      } else if (r.kind === 'more') e.append(line(f.cl === 2 ? tl('less') : tl('ndMore').replace('{n}', r.rest), '', () => (f.cl === 2 ? delete f.cl : (f.cl = 2), K.done())));
      else if (r.kind === 'ramp') e.append(rampBar(f));
      else {
        const k = paramIndex(f.id, p.k);
        if (p.t === 'r' || p.t === 'n') {
          const s = createSlider({ label: nm(p.n), min: p.min, max: p.max, step: p.step, value: f.v[k], def: p.def, soft: p.unit !== '°', formatValue: (v) => `${v}${p.unit || ''}`, onChange: (v) => setVal(f, k, v) }).el;
          const wave = K.iconBtn('wave', `${tl('modulate')}: ${nm(p.n)}`, (v) => openPop({ kind: 'mod', f, k: p.k }, v?.currentTarget ? v : { target: wave }), 'nd-wave' + (f.q?.[p.k] ? ' is-on' : ''));
          e.append(s, wave);
          e.addEventListener('contextmenu', (v) => (v.preventDefault(), openPop({ kind: 'mod', f, k: p.k }, { target: e })));
        } else if (p.t === 't') {
          const b = line(nm(p.n), '', () => (setVal(f, k, f.v[k] ? 0 : 1, true), b.isConnected && paint(), K.record()));
          b.classList.add('nd-tog');
          b.setAttribute('role', 'switch');
          const paint = () => b.setAttribute('aria-checked', String(!!f.v[k]));
          paint();
          e.append(b);
        } else if (p.t === 'd') e.append(line(nm(p.n), '', () => (setVal(f, k, 1 + Math.floor(Math.random() * 98)), K.record())));
        else if (p.k === 'pat') e.append(line(tl('pattern'), nm(K.patterns[f.v[k]].slice(1, 3)), (v) => openPop({ kind: 'pat', f, k: p.k }, v)));
        else {
          const tone = p.opts.length === 8 && /^Cor 1$/.test(p.opts[0][0]) ? K.tones(f)[f.v[k] % K.tones(f).length] : '';
          const b = line(nm(p.n), tone ? '\u200b' : nm(p.opts[f.v[k]]), (v) => openPop({ kind: 'list', f, k: p.k }, v));
          if (tone) (b.classList.add('nd-tone'), b.style.setProperty('--tone', tone));
          e.append(b);
        }
      }
      return e;
    }
    // a rampa desenhada, com um pegador em cada cor
    function rampBar(f) {
      const bar = mk('div', 'nd-ramp');
      const at = (k) => paramIndex(f.id, k);
      const paint = () => {
        const tones = K.tones(f);
        const N = f.v[at('n')];
        const hard = f.v[at('how')] === 2;
        let was = 0;
        const stops = Array.from({ length: N }, (_, i) => [(was = Math.max(was, f.v[at('p' + (i + 1))])), tones[f.v[at('c' + (i + 1))] % tones.length]]);
        bar.style.background = `linear-gradient(90deg, ${stops.flatMap(([p, c], i) => (hard && i ? [`${stops[i - 1][1]} ${p}%`, `${c} ${p}%`] : [`${c} ${p}%`])).join(', ')})`;
        bar.replaceChildren(...stops.map(([p, c], i) => {
          const h = mk('i', 'nd-stop');
          h.style.left = p + '%';
          h.style.background = c;
          h.dataset.k = i + 1;
          return h;
        }));
      };
      bar.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.stopPropagation();
        const r = bar.getBoundingClientRect();
        const N = f.v[at('n')];
        const t = ((e.clientX - r.left) / r.width) * 100;
        const near = Array.from({ length: N }, (_, i) => i + 1).sort((a, b) => Math.abs(f.v[at('p' + a)] - t) - Math.abs(f.v[at('p' + b)] - t))[0];
        const k = at('p' + near);
        const [lo, hi] = [near > 1 ? f.v[at('p' + (near - 1))] : 0, near < N ? f.v[at('p' + (near + 1))] : 100];
        let far = false;
        bar.setPointerCapture(e.pointerId);
        const move = (v) => {
          far ||= Math.abs(v.clientX - e.clientX) > 3;
          if (!far) return;
          f.v[k] = Math.round(Math.min(hi, Math.max(lo, ((v.clientX - r.left) / r.width) * 100)));
          paint();
          K.touched();
        };
        const up = () => {
          bar.removeEventListener('pointermove', move);
          bar.removeEventListener('pointerup', up);
          bar.removeEventListener('pointercancel', up);
          // só tocou: a cor dali passa pra próxima do tema
          if (!far) ((f.v[at('c' + near)] = (f.v[at('c' + near)] + 1) % Math.min(8, K.tones(f).length)), K.touched());
          K.done();
        };
        bar.addEventListener('pointermove', move);
        bar.addEventListener('pointerup', up);
        bar.addEventListener('pointercancel', up);
      });
      paint();
      bar.title = tl('ndRamp');
      return bar;
    }

    // ---- caixas ----
    function boxEl(i, name, [x, y], thumb) {
      const f = i < 0 ? IN : list[i];
      const shut = f !== IN && isShut(f);
      const b = mk('div', 'nd-box' + (now === f || team.has(f) ? ' is-on' : '') + (f !== IN && !f.on ? ' is-off' : '') + (f === IN ? ' is-in' : ` is-${FX[f.id].g}`) + (shut ? ' is-shut' : ''));
      b.dataset.i = i;
      b.style.cssText = `left:${x}px;top:${y}px;width:${W}px;height:${i < 0 ? M.inH : boxes[i].h}px;--head:${HEAD}px;--th:${th}px`;
      const head = mk('button', 'nd-name', name);
      head.title = name;
      head.setAttribute('aria-pressed', String(now === f || team.has(f)));
      head.addEventListener('click', (e) => !el.dataset.dragged && pick(f, e.shiftKey));
      head.addEventListener('dblclick', () => f !== IN && !K.phone() && fold([f]));
      head.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!d || f === IN) return;
        e.preventDefault();
        e.stopPropagation();
        f.xy = [pos[i][0] + d[0] * 24, pos[i][1] + d[1] * 24];
        refocus = true;
        K.done();
      });
      b.append(head, port('out', i, `${name}: ${tl('ndOut')}`));
      if (i >= 0 && !isBorn(f)) b.append(port('i', i, `${name}: ${tl('ndImage')}`));
      if (!shut) {
        thumb.className = 'nd-thumb';
        thumb.addEventListener('click', (e) => !el.dataset.dragged && pick(f, e.shiftKey));
        b.append(thumb);
      }
      if (i >= 0) {
        if (!K.phone()) {
          const turn = mk('button', 'nd-fold');
          turn.setAttribute('aria-label', `${name}: ${tl(shut ? 'ndUnfold' : 'ndFold')}`);
          turn.setAttribute('aria-expanded', String(!shut));
          turn.addEventListener('click', typed(() => !el.dataset.dragged && fold([f])));
          b.append(turn);
        }
        b.append(...boxes[i].rows.map((r) => rowEl(i, r)));
      }
      b.addEventListener('pointerdown', (e) => {
        if (e.button || e.target.closest('.nd-port')) return;
        const grab = e.target.closest('.nd-name, .nd-thumb');
        if (!grab) {
          // mexer num controle também escolhe a caixa
          if (now !== f) (team.clear(), !K.phone() && mark(f));
          if (e.target.closest('.nd-row') && e.pointerType !== 'touch') e.stopPropagation();
          return;
        }
        if (K.phone() && e.target.closest('.nd-thumb')) return;
        e.stopPropagation();
        const [sx, sy] = [e.clientX, e.clientY];
        const crew = i < 0 ? [] : team.has(f) ? [...team].map((g) => list.indexOf(g)) : [i];
        const p0 = crew.map((k) => [...pos[k]]);
        let far = false;
        let onWire = null;
        const move = (v) => {
          far ||= Math.hypot(v.clientX - sx, v.clientY - sy) > 5;
          if (!far || !crew.length) return;
          crew.forEach((k, n) => {
            pos[k] = [Math.round(p0[n][0] + (v.clientX - sx) / view.z), Math.round(p0[n][1] + (v.clientY - sy) / view.z)];
            const t = world.querySelector(`.nd-box[data-i="${k}"]`);
            t.style.left = pos[k][0] + 'px';
            t.style.top = pos[k][1] + 'px';
          });
          drawWires();
          // passar por cima de um fio de imagem encaixa a caixa nele
          const [cx, cy] = [pos[i][0] + W / 2, pos[i][1] + HEAD / 2];
          onWire = crew.length > 1 || isBorn(f) ? null : paths.find((w) => {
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
          if (!far || !crew.length) return;
          el.dataset.dragged = '1';
          setTimeout(() => delete el.dataset.dragged);
          keepPlaces();
          if (onWire) return edit(() => (splice(list, f, onWire.to), undefined));
          K.done();
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      });
      return b;
    }
    const keepPlaces = (M.keepPlaces = () => list.forEach((g, k) => (g.xy = pos[k].map(Math.round))));
    const size = [W * 2, th * 2];
    const upTo = (i) => list.slice(0, i + 1).map((f, k) => ({ ...f, o: k === i }));
    const bare = (i) => upTo(i).map(({ xy: _, cl, ...f }) => f);
    // o que fica por cima dos efeitos (texto, forma) esconderia o que a caixa faz
    const under = () => (S.layers.some((l) => !l.top) ? S.layers.filter((l) => !l.top) : S.layers);
    const look = () => JSON.stringify([S.layers, S.center, S.grid]);
    world.append(boxEl(-1, tl('ndIn'), [0, 0], K.thumb(() => 'nd:in' + look(), ...size, () => ({ layers: under(), stack: [], unit: 0.42 }))));
    list.forEach((f, i) => {
      world.append(boxEl(i, nm(FX[f.id].n), pos[i], isShut(f) ? null : K.thumb(() => 'nd:' + JSON.stringify(bare(i)) + look(), ...size, () => ({ layers: under(), stack: upTo(i), unit: 0.42 }))));
    });
    const out = mk('div', 'nd-box is-end', tl('ndEnd'));
    out.dataset.i = 'out';
    out.style.cssText = `left:${outPos[0]}px;top:${outPos[1]}px`;
    world.append(out);
    board.append(world);

    // ---- andar e aproximar ----
    const touches = new Map();
    let lasso = null;
    board.addEventListener('pointerdown', (e) => {
      if (e.button > 1) return;
      if (e.button === 0 && e.shiftKey && !K.phone()) {
        const r = board.getBoundingClientRect();
        lasso = { x: e.clientX, y: e.clientY, r, el: mk('div', 'nd-lasso') };
        board.append(lasso.el);
      } else touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (e.target === board || e.pointerType !== 'touch') board.setPointerCapture(e.pointerId);
    });
    board.addEventListener('pointermove', (e) => {
      mouse = [e.clientX, e.clientY];
      if (lasso) {
        const [x0, x1] = [Math.min(lasso.x, e.clientX), Math.max(lasso.x, e.clientX)];
        const [y0, y1] = [Math.min(lasso.y, e.clientY), Math.max(lasso.y, e.clientY)];
        lasso.el.style.cssText = `left:${x0 - lasso.r.left}px;top:${y0 - lasso.r.top}px;width:${x1 - x0}px;height:${y1 - y0}px`;
        lasso.hit = [...world.querySelectorAll('.nd-box[data-i]')].filter((b) => {
          const q = b.getBoundingClientRect();
          return +b.dataset.i >= 0 && q.left < x1 && q.right > x0 && q.top < y1 && q.bottom > y0;
        }).map((b) => list[b.dataset.i]);
        return;
      }
      const was = touches.get(e.pointerId);
      if (!was) return;
      const other = [...touches].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const d = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
        near(d([e.clientX, e.clientY]) / d(was), [(e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2]);
      } else {
        // o dedo num controle: de lado mexe nele, pra cima e pra baixo anda o quadro
        const slide = e.pointerType === 'touch' && e.target.closest?.('.rs, .nd-ramp');
        if (slide?.classList.contains('dragging') || slide?.classList.contains('nd-ramp')) return void touches.delete(e.pointerId);
        if (slide && Math.hypot(e.clientX - was[0], e.clientY - was[1]) < 7) return;
        if (slide && !touches.free) (slide.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId })), (touches.free = true));
        view.x += e.clientX - was[0];
        view.y += e.clientY - was[1];
        if (Math.hypot(e.clientX - was[0], e.clientY - was[1]) > 2) el.dataset.dragged = '1';
        show();
        if (pop) ((pop = null), paintPop());
      }
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    });
    for (const n of ['pointerup', 'pointercancel'])
      board.addEventListener(n, (e) => {
        touches.delete(e.pointerId);
        touches.free = false;
        setTimeout(() => delete el.dataset.dragged);
        if (!lasso) return;
        lasso.el.remove();
        if (lasso.hit) ((team = new Set(lasso.hit)), lasso.hit[0] ? mark(lasso.hit.at(-1)) : paintPick());
        lasso = null;
      });
    board.addEventListener('dblclick', (e) => e.target === board && openAdd({ at: xy(e) }, e));
    board.addEventListener('contextmenu', (e) => e.target === board && (e.preventDefault(), openAdd({ at: xy(e) }, e)));
    function near(k, [cx, cy]) {
      const r = board.getBoundingClientRect();
      const z = Math.min(2, Math.max(0.2, view.z * k));
      const [px, py] = [cx - r.left, cy - r.top];
      view.x = px - ((px - view.x) * z) / view.z;
      view.y = py - ((py - view.y) * z) / view.z;
      view.z = z;
      show();
      if (pop) ((pop = null), paintPop());
    }
    board.addEventListener('wheel', (e) => (e.preventDefault(), e.stopPropagation(), near(Math.exp(-e.deltaY * 0.0014), [e.clientX, e.clientY])), { passive: false });

    // ---- barra ----
    const act = (text, fn, cls = '') => {
      const b = mk('button', 'nd-act ' + cls, text);
      b.addEventListener('click', fn);
      return b;
    };
    const need = (b) => (b.classList.add('nd-need'), (b.disabled = now === IN), b);
    const bar = mk('div', 'nd-bar');
    const add = act(tl('ndAdd'), () => {
      const r = add.getBoundingClientRect();
      const o = el.getBoundingClientRect();
      openAdd({}, null, { x: r.left - o.left, y: r.bottom - o.top + 6 });
    }, 'is-main nd-add');
    bar.append(
      add,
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
    const tools = box2(
      'nd-tools',
      need(act(tl('ndSee'), () => see())),
      need(K.iconBtn('copy', tl('dup'), () => twin())),
      need(K.iconBtn('eye', tl('on'), () => mute())),
      need(K.iconBtn('trash', tl('remove'), () => cut())),
      mk('i', 'nd-gap'),
      K.iconBtn('undo', tl('ndUndo'), K.undo),
      K.iconBtn('redo', tl('ndRedo'), K.redo),
      K.iconBtn('grid', tl('ndTidy'), () => (list.forEach((f) => delete f.xy), (view.set = false), K.done())),
      K.iconBtn('fit', tl('vFit'), fit)
    );
    bar.append(tools);
    const shut = K.iconBtn('close', tl('ndClose'), K.close, 'nd-shut');
    const tip = mk('p', 'nd-tip', tl(armed ? 'ndTo' : 'ndTip'));
    tip.setAttribute('role', 'status');
    const keys = K.phone() ? null : mk('p', 'nd-tip nd-keys', tl('ndKeys'));
    el.append(box2('nd-top', bar, shut), board, box2('nd-foot', tip, keys));
    if (!K.phone()) el.append(K.splitter());
    drawWires();
    if (view.set) show();
    if (pop && pop.f && !list.includes(pop.f)) pop = null;
    paintPop();
    requestAnimationFrame(() => {
      if (!view.set) fit();
      if (refocus) el.querySelector('.nd-box.is-on .nd-name')?.focus({ preventScroll: true });
      refocus = false;
    });
    return el;
  }

  // ---- o que abre por cima: opções, movimento, onde aparece e o menu de adicionar ----
  function paintPop() {
    el.querySelector('.nd-pop')?.remove();
    if (!pop) return;
    const p = pop;
    const w = mk('div', 'nd-pop is-' + p.kind);
    w.setAttribute('role', 'dialog');
    const { f } = p;
    if (p.kind === 'list') {
      const par = FX[f.id].p[paramIndex(f.id, p.k)];
      const k = paramIndex(f.id, p.k);
      const tones = par.opts.length === 8 && /^Cor 1$/.test(par.opts[0][0]) ? K.tones(f) : null;
      w.setAttribute('aria-label', nm(par.n));
      par.opts.slice(0, tones ? tones.length : undefined).forEach((o, i) => {
        const b = mk('button', 'nd-opt' + (f.v[k] === i ? ' is-on' : ''), nm(o));
        if (tones) (b.classList.add('nd-tone'), b.style.setProperty('--tone', tones[i % tones.length]));
        b.addEventListener('click', () => ((f.v[k] = i), (pop = null), K.touched(), K.done()));
        w.append(b);
      });
    } else if (p.kind === 'add') paintAdd(w, p);
    else {
      const name = p.kind === 'mod' ? nm(FX[f.id].p[paramIndex(f.id, p.k)].n) : nm(FX[f.id].n);
      w.setAttribute('aria-label', name);
      w.append(mk('b', 'nd-pop-name', name));
      const par = FX[f.id].p[paramIndex(f.id, p.k)];
      w.append(...(p.kind === 'mod' ? K.modEls(f, par) : p.kind === 'where' ? K.whereEls(f) : p.kind === 'pat' ? [K.patEls(f)] : K.extraEls(f)).filter(Boolean));
    }
    el.append(w);
    const [W, H] = [el.clientWidth, el.clientHeight];
    const h = Math.min(w.offsetHeight, H - 16);
    w.style.left = Math.max(8, Math.min(W - w.offsetWidth - 8, p.x)) + 'px';
    w.style.top = Math.max(8, p.y + h > H - 8 ? (p.up && p.up - h > 8 ? p.up - h : H - 8 - h) : p.y) + 'px';
    if (p.kind === 'add' && !K.phone()) w.querySelector('input').focus({ preventScroll: true });
    else w.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }
  function openAdd(what, e, at) {
    const o = el.getBoundingClientRect();
    pop = { kind: 'add', ...what, ...(at || { x: (e?.clientX ?? o.left + o.width / 2) - o.left, y: (e?.clientY ?? o.top + 60) - o.top }) };
    paintPop();
  }
  function paintAdd(w, p) {
    w.setAttribute('aria-label', tl('ndAdd'));
    const find = mk('input', 'preset-name-input ph-text');
    find.type = 'search';
    find.placeholder = tl('find');
    find.setAttribute('aria-label', tl('find'));
    const box = mk('div', 'nd-all');
    // quem não junta nada vem depois das contas
    const order = [...GROUPS].sort((a, b) => (b[0] === 'node') - (a[0] === 'node') || (b[0] === 'make') - (a[0] === 'make'));
    const paint = () => {
      const q = plainWord(find.value.trim());
      box.replaceChildren();
      for (const [g, ...name] of order) {
        const hits = Object.values(FX).filter((e) => e.g === g && (!q || plainWord([...e.n, ...name].join(' ')).includes(q)));
        if (!hits.length) continue;
        box.append(mk('p', 'nd-group', nm(name)));
        for (const e of hits) {
          const b = mk('button', 'nd-opt', nm(e.n));
          b.addEventListener('click', () => create(e.id, p));
          box.append(b);
        }
      }
      if (!box.firstChild) box.append(mk('p', 'nd-group', tl('noFind')));
      box.querySelector('.nd-opt')?.classList.add('is-first');
    };
    find.addEventListener('input', paint);
    w.addEventListener('keydown', (e) => {
      const all = [...box.querySelectorAll('.nd-opt')];
      const at = all.indexOf(document.activeElement);
      if (e.key === 'Enter' && at < 0 && all[0]) (e.preventDefault(), all[0].click());
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const to = at + (e.key === 'ArrowDown' ? 1 : -1);
        to < 0 ? find.focus() : all[Math.min(all.length - 1, to)]?.focus();
      }
    });
    paint();
    w.append(find, box);
  }
  // desce até achar um vão: caixa nova nunca nasce em cima de outra
  function clear(spots) {
    const M = last;
    const all = [...M.pos.map((q, i) => [...q, M.boxes[i].h]), [0, 0, M.inH]];
    let dy = 0;
    for (let n = 0; n < 60; n++) {
      let more = 0;
      for (const [x, y, h] of spots)
        for (const q of all) if (Math.abs(q[0] - x) < M.W + 12 && y + dy < q[1] + q[2] + 20 && y + dy + h + 20 > q[1]) more = Math.max(more, q[1] + q[2] + 24 - y - dy);
      if (!more) break;
      dy += more;
    }
    return dy;
  }
  function create(id, { at, src, to, port }) {
    pop = null;
    if (S.stack.length >= MAX_STACK) return (paintPop(), K.toast(tl('fxFull')));
    const fx = makeFx(id);
    const M = last;
    const from = src ?? picked();
    const bare = !M.list.length;
    M.keepPlaces();
    const near = to || from;
    const p = near === IN ? [0, 0] : M.pos[M.list.indexOf(near)] || [0, 0];
    const spot = at ? [...at] : [p[0] + (to ? -1 : 1) * (M.W + 68), FX[id].born ? p[1] + 200 : p[1]];
    if (at && to) spot[0] -= M.W;
    spot[1] += clear([[...spot, 380]]);
    fx.xy = bare && !at ? undefined : spot.map(Math.round);
    if (!fx.xy) delete fx.xy;
    chosen = null;
    team.clear();
    K.setOpenFx(fx);
    K.track(id);
    edit((list) => {
      const end = list.find((f) => f.o);
      const alone = to || FX[id].born;
      grow(list, fx, alone ? IN : from);
      if (alone && end) (list.forEach((f) => delete f.o), (end.o = true));
      if (to) return link(list, to, port, fx);
    });
    requestAnimationFrame(() => reveal(fx));
  }
  // traz a caixa pra dentro da vista, andando o mínimo
  function reveal(f) {
    const i = last.list.indexOf(f);
    if (i < 0 || !view.set) return;
    const [bw, bh] = [last.board.clientWidth, last.board.clientHeight];
    const [x, y] = [last.pos[i][0] * view.z + view.x, last.pos[i][1] * view.z + view.y];
    const dx = K.phone() ? (bw - last.W * view.z) / 2 - x : x < 16 ? 16 - x : Math.min(0, bw - 16 - (x + last.W * view.z));
    const dy = K.phone() ? 12 - y : y < 12 ? 12 - y : Math.min(0, Math.max(12 - y, bh - 12 - (y + last.boxes[i].h * view.z)));
    if (!dx && !dy) return;
    view.x += dx;
    view.y += dy;
    last.board.firstChild.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
    last.board.style.backgroundPosition = `${view.x}px ${view.y}px`;
  }
  const fold = (all) => {
    const shut = all.some((f) => f.cl !== 1);
    last.keepPlaces();
    all.forEach((f) => (shut ? (f.cl = 1) : delete f.cl));
    K.done();
  };
  const mute = () => {
    const all = chosenAll();
    const on = !all.some((f) => f.on);
    all.forEach((f) => (f.on = on));
    if (all.length) K.done();
  };
  const cut = () => {
    const all = chosenAll();
    if (!all.length) return;
    last.keepPlaces();
    team.clear();
    K.cut(all);
  };
  const see = () => {
    const now = picked();
    if (now !== IN) edit((list) => list.forEach((f) => (f === now ? (f.o = true) : delete f.o)));
  };
  // cópias recebem dos mesmos lugares; entre elas, os fios vão junto
  const twin = () => {
    const all = chosenAll();
    if (!all.length) return;
    if (S.stack.length + all.length > MAX_STACK) return K.toast(tl('fxFull'));
    last.keepPlaces();
    const made = new Map();
    edit((list) => {
      const end = list.find((f) => f.o);
      const order = list.filter((f) => all.includes(f));
      const down = clear(order.map((f) => [f.xy[0] + 40, f.xy[1] + 60, last.boxes[last.list.indexOf(f)].h]));
      for (const f of order) {
        const c = dupe(f);
        c.xy = [f.xy[0] + 40, f.xy[1] + 60 + down];
        const { i, j, mm } = c;
        grow(list, c, IN);
        const same = (id) => made.get(id)?.n ?? id;
        c.i = same(i);
        if (j) c.j = same(j);
        else delete c.j;
        if (mm) c.mm = Object.fromEntries(Object.entries(mm).map(([k, v]) => [k, same(v)]));
        made.set(f.n, c);
      }
      list.forEach((f) => delete f.o);
      if (end) end.o = true;
      team = new Set(made.size > 1 ? made.values() : []);
      chosen = null;
      K.setOpenFx([...made.values()].at(-1));
    });
  };

  // ---- teclado: os atalhos de quem vem do Blender ----
  function onKey(e) {
    if (!el.isConnected || !K.isOpen()) return;
    if (e.key === 'Escape' && pop) return (e.preventDefault(), e.stopImmediatePropagation(), (pop = null), paintPop());
    if (e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open], [aria-modal=true]')) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (k === 'd') (e.preventDefault(), e.stopImmediatePropagation(), twin());
      return;
    }
    const onSlider = e.target.closest?.('[role=slider]') && ['home', 'end'].includes(k);
    const run = e.altKey || onSlider ? null : e.shiftKey ? { a: () => openAdd({ at: spotNow() }, mouseHere()), d: twin }[k] : { m: mute, x: cut, delete: cut, backspace: cut, h: () => chosenAll().length && fold(chosenAll()), home: () => last.fit(), o: see }[k];
    // as letras das ferramentas da imagem não valem aqui
    if (!run) return void (/^[a-z]$/.test(k) && e.stopImmediatePropagation());
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) run();
  }
  const inside = () => {
    const r = last.board.getBoundingClientRect();
    return mouse && mouse[0] > r.left && mouse[0] < r.right && mouse[1] > r.top && mouse[1] < r.bottom;
  };
  const mouseHere = () => (inside() ? { clientX: mouse[0], clientY: mouse[1] } : null);
  const spotNow = () => (inside() ? last.xy(mouseHere()) : undefined);
  const onAway = (e) => {
    if (!pop || !el.isConnected || e.target.closest?.('.nd-pop, .control-select-panel, .nd-line, .nd-wave, .nd-add, [aria-modal=true], dialog')) return;
    pop = null;
    paintPop();
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('pointerdown', onAway, true);
  return {
    el, build, picked,
    branched: () => branched(row()),
    refit: () => ((view.set = false), (pop = null), team.clear()),
    pickIn: (v) => (chosen = v ? IN : null),
    destroy: () => (document.removeEventListener('keydown', onKey, true), document.removeEventListener('pointerdown', onAway, true)),
  };
}
