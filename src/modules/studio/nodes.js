// A tela dos Nós: os mesmos efeitos da lista, como caixas ligadas por fios. A
// caixa se basta: tem todos os controles do efeito, e cada controle tem uma
// entrada. Fio creme leva imagem; fio vermelho leva um mapa, que manda num
// controle (branco vale o que está nele, preto vale zero).
import { isOff, isTwoWay, muted, offOf, turn as turnKnob, workOrder } from './knobs.js';
import { switchPill } from './fxRows.js';
import { plainWord, fxWords, wordHit } from './search.js';
import { FX, GROUPS, MAX_STACK, makeFx, cleanStack, paramIndex, hasCenter, WHERE } from './effects.js';
import { underFinger } from './handles.js';
import { createSlider } from '../../ui/controls/slider.js';
import { MASK, IN, rowOf, inputOf, secondOf, mapsOf, outOf, freeze, tidy, link, unlink, loops, grow, splice, dupe, places, startOf, canLink, isSecond, isBorn, branched, linked, free, openPort, bestPort, unused, detach, beside, after, become, chainCopy, downstream, dress, take, put, IDEAS } from './links.js';

const CLIP = 'kata:nos:'; // o que marca as caixas na área de transferência
const FRAMES = ['#3aa1d8', '#ea4530', '#f1eec0', '#8f907c'];
const CTRL = /Mac|iP/.test(globalThis.navigator?.platform || '') ? 'Cmd' : 'Ctrl';
const [UP, RIGHT, LEFT] = ['\u2191', '\u2192', '\u2190'];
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
const wire = ([ax, ay], [bx, by]) => {
  const g = bx - ax > 40 ? 16 : 24;
  return `M${ax} ${ay}H${ax + g}L${bx - g} ${by}H${bx}`;
};

// os cantos do fio, pra saber onde ele passa
const bends = ([ax, ay], [bx, by]) => {
  const g = bx - ax > 40 ? 16 : 24;
  return [[ax, ay], [ax + g, ay], [bx - g, by], [bx, by]];
};
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const apart = ([x, y], [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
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
  let clip = null; // as caixas copiadas por último
  let was = null; // quem estava na saída antes de espiar outra
  let held = null; // caixas presas ao mouse, com G
  let mouse = null; // onde o mouse está, pra abrir o menu ali
  const row = () => rowOf(S.stack, S.layers);
  const titleOf = (f) => f.nk || nm(FX[f.id].n);
  const byX = (all) => [...all].sort((a, b) => last.pos[last.list.indexOf(a)][0] - last.pos[last.list.indexOf(b)][0]);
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
  const isShut = (f) => !!FX[f.id].pass || (K.phone() ? f !== picked() : f.cl === 1);

  // ---- o que cada caixa mostra ----
  // desligado na linha: só a chave e o nome, como no painel
  const asleep = (f, p, linked) => !linked && offOf(f.id, p) !== null && isOff(f, p) && (!isTwoWay(p) || muted(f, p));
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
    const all = def.ui === 'curve' ? [] : workOrder(f.id, def.p.map((p) => p.k)).map((k) => def.p[paramIndex(f.id, k)]).filter((p) => K.visible(f, p));
    const first = all.filter((p) => !p.fin).slice(0, SHORT);
    const show = f.cl === 2 ? all : all.filter((p) => first.includes(p) || Object.hasOwn(maps, p.k));
    if (def.stops) rows.push({ kind: 'ramp', h: phone ? 40 : 30 });
    for (const p of show) rows.push({ p, kind: p.t, port: canLink(f, p) ? 'm:' + p.k : '', h: (p.t === 'r' || p.t === 'n') && !asleep(f, p, Object.hasOwn(maps, p.k)) ? hs : hr });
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
      if (FX[f.id].pass) return { rows: [], ports: {}, h: HEAD, w: phone ? 84 : 46 };
      const rows = isShut(f) ? [] : rowsOf(list, i);
      let y = HEAD + (isShut(f) ? 0 : th + 4);
      const ports = {};
      for (const r of rows) {
        if (r.port) ports[r.port] = y + r.h / 2;
        r.y = y;
        y += r.h;
      }
      return { rows, ports, h: y + (rows.length ? 6 : 0), w: W };
    });
    // lugares: o que a pessoa pôs à mão, ou a arrumação de sempre
    const spot = places(list);
    const top = {};
    const low = HEAD + th + 40; // o fio reto da saída passa em cima, livre
    const auto = [];
    const inPos = [...(S.ndAt?.in || [0, 0])];
    [...list.keys()].sort((a, b) => spot[a][1] - spot[b][1]).forEach((i) => {
      const [c, l] = spot[i];
      const y = l === 0 ? 0 : Math.max(top[c] ?? 0, low);
      auto[i] = [inPos[0] + c * (W + 68), inPos[1] + y];
      top[c] = Math.max(top[c] ?? 0, y + boxes[i].h + 26);
    });
    const pos = list.map((f, i) => (f.xy ? [...f.xy] : auto[i]));
    return { list, W, HEAD, th, boxes, pos, inPos, inH: HEAD + th };
  }

  function build() {
    const M = (last = measure());
    const { list, W, HEAD, th, boxes, pos, inPos } = M;
    team = new Set([...team].filter((f) => list.includes(f)));
    const outAt = outOf(list);
    const place = (i) => (i < 0 ? inPos : pos[i]);
    const outPos = (M.outPos = S.ndAt?.out ? [...S.ndAt.out] : [Math.max(inPos[0], ...pos.map((p) => p[0])) + W + 68, place(outAt)[1]]);
    const now = picked();
    const wide = (i) => (i < 0 ? W : boxes[i].w);
    const outPort = (i) => [place(i)[0] + wide(i), place(i)[1] + HEAD / 2];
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
      if (!isBorn(f)) paths.push({ p: addPath('nd-wire'), a: () => outPort(a), b: () => inPort(i, 'i'), to: f, from: a, hit: [f, 'i', a] });
      if (b !== null) paths.push({ p: addPath('nd-wire'), a: () => outPort(b), b: () => inPort(i, 'j'), hit: [f, 'j', b] });
      for (const [k, m] of Object.entries(mapsOf(list, i))) paths.push({ p: addPath('nd-wire is-map'), a: () => outPort(m), b: () => inPort(i, 'm:' + k), hit: [f, 'm:' + k, m] });
    });
    paths.push({ p: addPath('nd-wire is-end'), a: () => outPort(outAt), b: () => [outPos[0], outPos[1] + 14], hit: ['out', '', outAt] });
    const loose = addPath('nd-wire is-loose');

    const xy = (e) => {
      const r = board.getBoundingClientRect();
      return [(e.clientX - r.left - view.x) / view.z, (e.clientY - r.top - view.y) / view.z];
    };
    const wireAt = (e) => {
      const p = xy(e);
      return paths.find((w) => bends(w.a(), w.b()).some((q, k, all) => k && apart(p, all[k - 1], q) < 9 / view.z));
    };
    const show = () => {
      world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
      board.style.backgroundPosition = `${view.x}px ${view.y}px`;
      board.style.backgroundSize = `${24 * view.z}px ${24 * view.z}px`;
    };
    function fit() {
      const all = [[...inPos, M.inH], ...pos.map((p, i) => [...p, boxes[i].h]), [...outPos, 28]];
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
    M.show = show;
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
        if ((p.t === 'r' || p.t === 'n') && asleep(f, p, e.classList.contains('is-linked'))) {
          const b = line(nm(p.n), '', () => (turnKnob(f, p, true), K.done()));
          b.classList.add('nd-tog');
          b.setAttribute('role', 'switch');
          b.setAttribute('aria-checked', 'false');
          e.append(b);
        } else if (p.t === 'r' || p.t === 'n') {
          const s = createSlider({ label: nm(p.n), min: p.min, max: p.max, step: p.step, value: f.v[k], def: p.def, soft: p.unit !== '°', formatValue: (v) => `${v}${p.unit || ''}`, onChange: (v) => setVal(f, k, v) }).el;
          const wave = K.iconBtn('wave', `${tl('modulate')}: ${nm(p.n)}`, (v) => openPop({ kind: 'mod', f, k: p.k }, v?.currentTarget ? v : { target: wave }), 'nd-wave' + (f.q?.[p.k] ? ' is-on' : ''));
          e.append(s, wave);
          if (offOf(f.id, p) !== null && !isOff(f, p) && !e.classList.contains('is-linked')) {
            e.classList.add('has-sw');
            e.append(switchPill(true, nm(p.n), () => (turnKnob(f, p, false), K.done())));
          }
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
      if (f !== IN && FX[f.id].pass) b.classList.add('is-pass');
      b.style.cssText = `left:${x}px;top:${y}px;width:${wide(i)}px;height:${i < 0 ? M.inH : boxes[i].h}px;--head:${HEAD}px;--th:${th}px`;
      const head = mk('button', 'nd-name', name);
      head.title = name;
      head.setAttribute('aria-pressed', String(now === f || team.has(f)));
      head.addEventListener('click', (e) => {
        if (el.dataset.dragged) return;
        if (e.shiftKey && (e.ctrlKey || e.metaKey) && f !== IN) return (pick(f), see());
        pick(f, e.shiftKey);
      });
      head.addEventListener('dblclick', () => f !== IN && !K.phone() && fold([f]));
      head.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        if (f === IN) S.ndAt = { ...S.ndAt, in: [inPos[0] + d[0] * 24, inPos[1] + d[1] * 24] };
        else f.xy = [pos[i][0] + d[0] * 24, pos[i][1] + d[1] * 24];
        refocus = true;
        K.done();
      });
      b.append(head, port('out', i, `${name}: ${tl('ndOut')}`));
      if (i >= 0 && !isBorn(f)) b.append(port('i', i, `${name}: ${tl('ndImage')}`));
      if (!shut) {
        thumb.className = 'nd-thumb';
        thumb.addEventListener('click', (e) => {
          if (el.dataset.dragged) return;
          if (e.shiftKey && (e.ctrlKey || e.metaKey) && f !== IN) return (pick(f), see());
          pick(f, e.shiftKey);
        });
        b.append(thumb);
      }
      b.addEventListener('contextmenu', (e) => {
        if (f === IN || e.defaultPrevented || e.target.closest('.nd-row')) return;
        e.preventDefault();
        if (!team.has(f)) (team.clear(), mark(f));
        openActs(e);
      });
      if (i >= 0) {
        if (!FX[f.id].pass) {
          // colado no nome: troca o efeito sem mexer no lugar nem nos fios
          const side = mk('div', 'nd-side-name' + (K.phone() ? ' is-phone' : ''));
          side.dataset.name = name;
          const swap = mk('button', 'nd-swap');
          swap.setAttribute('aria-label', `${name}: ${tl('ndSwitch')}`);
          swap.setAttribute('aria-haspopup', 'dialog');
          swap.title = tl('ndSwitch');
          swap.addEventListener('click', typed((e) => {
            if (el.dataset.dragged) return;
            if (!team.has(f)) (team.clear(), mark(f));
            openPop({ kind: 'add', swap: true, f }, e);
          }));
          side.append(swap);
          b.append(side);
        }
        if (!K.phone() && !FX[f.id].pass) {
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
          if (now !== f && !e.target.closest('.nd-swap')) (team.clear(), !K.phone() && mark(f));
          // o fundo segura o ponteiro: sem parar aqui o clique não chega no botão
          if (e.target.closest('.nd-row, .nd-swap, .nd-fold') && e.pointerType !== 'touch') e.stopPropagation();
          return;
        }
        if (K.phone() && e.target.closest('.nd-thumb')) return;
        e.stopPropagation();
        const [sx, sy] = [e.clientX, e.clientY];
        // com tudo escolhido, a imagem e a saída vão junto
        const crew = i < 0 ? [-1] : team.has(f) ? [...[...team].map((g) => list.indexOf(g)), ...(team.size === list.length ? [-1, 'out'] : [])] : [i];
        const loosen = i >= 0 && e.altKey && crew.length === 1;
        const p0 = crew.map((k) => [...spotOf(k)]);
        let far = false;
        let onWire = null;
        const move = (v) => {
          far ||= Math.hypot(v.clientX - sx, v.clientY - sy) > 5;
          if (!far || !crew.length) return;
          carry(crew, p0, (v.clientX - sx) / view.z, (v.clientY - sy) / view.z);
          // passar por cima de um fio de imagem encaixa a caixa nele
          if (loosen || i < 0) return;
          const [cx, cy] = [pos[i][0] + wide(i) / 2, pos[i][1] + HEAD / 2];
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
          keepPlaces(crew);
          if (loosen) return edit((all) => void free(all, f));
          if (onWire) return edit(() => (splice(list, f, onWire.to), undefined));
          K.done();
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      });
      return b;
    }
    // leva as caixas junto com a mão; fios e molduras acompanham
    const spotOf = (M.spotOf = (k) => (k === 'out' ? outPos : place(k)));
    const carry = (M.carry = (crew, p0, dx, dy) => {
      crew.forEach((k, n) => {
        const to = spotOf(k);
        to[0] = Math.round(p0[n][0] + dx);
        to[1] = Math.round(p0[n][1] + dy);
        const t = world.querySelector(`.nd-box[data-i="${k}"]`);
        t.style.left = to[0] + 'px';
        t.style.top = to[1] + 'px';
      });
      drawWires();
      drawFrames();
    });
    // ---- molduras: um fundo com nome, em volta de quem anda junto ----
    const frames = new Map();
    list.forEach((f, i) => f.fr && (frames.get(f.fr[0]) || frames.set(f.fr[0], { ids: [], name: f.fr[1], tone: f.fr[2] }).get(f.fr[0])).ids.push(i));
    function drawFrames() {
      for (const g of frames.values()) {
        const x0 = Math.min(...g.ids.map((i) => pos[i][0])) - 26;
        const y0 = Math.min(...g.ids.map((i) => pos[i][1])) - 48;
        g.el.style.cssText = `left:${x0}px;top:${y0}px;width:${Math.max(...g.ids.map((i) => pos[i][0] + wide(i))) + 26 - x0}px;height:${Math.max(...g.ids.map((i) => pos[i][1] + boxes[i].h)) + 22 - y0}px;--tone:${FRAMES[g.tone]}`;
      }
    }
    for (const [id, g] of frames) {
      g.el = mk('div', 'nd-frame');
      const b = mk('button', 'nd-frame-name', g.name || tl('ndFrame'));
      b.dataset.fr = id;
      b.addEventListener('click', (e) => {
        if (el.dataset.dragged) return;
        team = new Set(g.ids.map((i) => list[i]));
        mark(list[g.ids.at(-1)]);
        openPop({ kind: 'frame', id }, e);
      });
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.stopPropagation();
        const p0 = g.ids.map((k) => [...pos[k]]);
        let far = false;
        const move = (v) => {
          far ||= Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) > 5;
          if (far) carry(g.ids, p0, (v.clientX - e.clientX) / view.z, (v.clientY - e.clientY) / view.z);
        };
        const up = () => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          if (!far) return;
          el.dataset.dragged = '1';
          setTimeout(() => delete el.dataset.dragged);
          keepPlaces();
          K.done();
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      });
      g.el.append(b);
      world.prepend(g.el);
    }
    drawFrames();
    const keepPlaces = (M.keepPlaces = (moved = []) => {
      list.forEach((g, k) => (g.xy = pos[k].map(Math.round)));
      if (moved.includes(-1)) S.ndAt = { ...S.ndAt, in: inPos.map(Math.round) };
      if (moved.includes('out')) S.ndAt = { ...S.ndAt, out: outPos.map(Math.round) };
    });
    const size = [W * 2, th * 2];
    const upTo = (i) => list.slice(0, i + 1).map((f, k) => ({ ...f, o: k === i }));
    const bare = (i) => upTo(i).map(({ xy: _, cl, nk, fr, ...f }) => f);
    // o que fica por cima dos efeitos (texto, forma) esconderia o que a caixa faz
    const under = () => (S.layers.some((l) => !l.top) ? S.layers.filter((l) => !l.top) : S.layers);
    const look = () => JSON.stringify([S.layers, S.center, S.grid]);
    world.append(boxEl(-1, tl('ndIn'), inPos, K.thumb(() => 'nd:in' + look(), ...size, () => ({ layers: under(), stack: [], unit: 0.42 }))));
    list.forEach((f, i) => {
      world.append(boxEl(i, titleOf(f), pos[i], isShut(f) ? null : K.thumb(() => 'nd:' + JSON.stringify(bare(i)) + look(), ...size, () => ({ layers: under(), stack: upTo(i), unit: 0.42 }))));
    });
    const out = mk('div', 'nd-box is-end', tl('ndEnd'));
    out.dataset.i = 'out';
    out.style.cssText = `left:${outPos[0]}px;top:${outPos[1]}px`;
    out.tabIndex = 0;
    out.setAttribute('role', 'button');
    out.setAttribute('aria-label', `${tl('ndEnd')}: ${tl('ndGrab')}`);
    out.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      carry(['out'], [[...outPos]], d[0] * 24, d[1] * 24);
      keepPlaces(['out']);
      K.record();
    });
    out.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.stopPropagation();
      const p0 = [[...outPos]];
      let far = false;
      const move = (v) => {
        far ||= Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) > 5;
        if (far) carry(['out'], p0, (v.clientX - e.clientX) / view.z, (v.clientY - e.clientY) / view.z);
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        if (far) (keepPlaces(['out']), K.done());
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
    world.append(out);
    board.append(world);

    // ---- andar e aproximar ----
    const touches = new Map();
    let lasso = null;
    let knife = null; // o risco que corta fios
    // Node Wrangler: arrastar de uma caixa até a outra, sem mirar na bolinha
    const nearest = (e) => {
      const p = xy(e);
      const gap = (i) => {
        const [x, y] = place(i);
        const h = i < 0 ? M.inH : boxes[i].h;
        return Math.hypot(Math.max(x - p[0], 0, p[0] - x - wide(i)), Math.max(y - p[1], 0, p[1] - y - h));
      };
      return [-1, ...list.keys()].sort((a, b) => gap(a) - gap(b))[0];
    };
    board.addEventListener('pointerdown', (e) => {
      const mix = (e.ctrlKey || e.metaKey) && e.shiftKey;
      if (e.button !== 2 || !(e.altKey || mix) || held) return;
      e.preventDefault();
      e.stopPropagation();
      const a = nearest(e);
      const trace = addPath('nd-wire is-knife');
      const glow = (i) => world.querySelectorAll('.nd-box').forEach((b) => b.classList.toggle('is-aim', b.dataset.i === String(i) || b.dataset.i === String(a)));
      glow(a);
      let to = a;
      const move = (v) => {
        to = nearest(v);
        glow(to);
        trace.setAttribute('d', wire(outPort(a), xy(v)));
      };
      const quiet = (v) => (v.preventDefault(), v.stopImmediatePropagation());
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        setTimeout(() => removeEventListener('contextmenu', quiet, true), 60);
        trace.remove();
        glow(null);
        if (to !== a && to >= 0) lazy(a < 0 ? IN : list[a], list[to], mix);
      };
      addEventListener('contextmenu', quiet, true);
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    }, true);
    board.addEventListener('pointerdown', (e) => {
      if (held) return;
      if ((e.ctrlKey || e.metaKey) && e.button !== 1 && !e.shiftKey) {
        knife = { a: xy(e), b: xy(e), el: addPath('nd-wire is-knife') };
        return board.setPointerCapture(e.pointerId);
      }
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
      if (knife) {
        knife.b = xy(e);
        knife.el.setAttribute('d', `M${knife.a.join(' ')}L${knife.b.join(' ')}`);
        knife.hits = paths.filter((w) => w.hit && w.hit[0] !== 'out' && bends(w.a(), w.b()).some((q, k, all) => k && cross(all[k - 1], q, knife.a, knife.b)));
        return paths.forEach((w) => w.p.classList.toggle('is-gone', knife.hits.includes(w)));
      }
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
        const slide = underFinger(e, '.rs, .nd-ramp');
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
        if (knife) {
          const { hits } = knife;
          knife.el.remove();
          knife = null;
          return hits?.length ? edit(() => hits.forEach((w) => unlink(w.hit[0], w.hit[1]))) : undefined;
        }
        touches.delete(e.pointerId);
        touches.free = false;
        setTimeout(() => delete el.dataset.dragged);
        if (!lasso) return;
        lasso.el.remove();
        if (lasso.hit) ((team = new Set(lasso.hit)), lasso.hit[0] ? mark(lasso.hit.at(-1)) : paintPick());
        lasso = null;
      });
    // no fio: põe um reroute ali
    const onLine = (e) => {
      const w = wireAt(e);
      if (!w) return openAdd({ at: xy(e) }, e);
      if (S.stack.length >= MAX_STACK) return K.toast(tl('fxFull'));
      const [to, port, from] = w.hit;
      const p = makeFx('pass');
      const at = xy(e);
      keepPlaces();
      p.xy = [at[0] - 23, at[1] - HEAD / 2].map(Math.round);
      edit((all) => {
        const end = all.find((f) => f.o);
        grow(all, p, from < 0 ? IN : list[from]);
        all.forEach((f) => delete f.o);
        if (to === 'out') return void (p.o = true);
        if (end) end.o = true;
        return link(all, to, port, p);
      });
    };
    board.addEventListener('dblclick', (e) => e.target === board && onLine(e));
    board.addEventListener('contextmenu', (e) => {
      if (e.target !== board) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || held) return;
      e.shiftKey ? onLine(e) : openAdd({ at: xy(e) }, e);
    });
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
      act(tl('ndActs'), (e) => openActs(e, true), 'nd-acts'),
      need(K.iconBtn('copy', tl('dup'), () => twin())),
      need(K.iconBtn('eye', tl('on'), () => mute())),
      need(K.iconBtn('trash', tl('remove'), () => cut())),
      mk('i', 'nd-gap'),
      K.iconBtn('undo', tl('ndUndo'), K.undo),
      K.iconBtn('redo', tl('ndRedo'), K.redo),
      K.iconBtn('grid', tl('ndTidy'), () => (list.forEach((f) => delete f.xy), (S.ndAt = null), (view.set = false), K.done())),
      K.iconBtn('fit', tl('ndFit'), fit)
    );
    bar.append(tools);
    const shut = K.iconBtn('close', tl('ndClose'), K.close, 'nd-shut');
    const tip = mk('p', 'nd-tip', tl(armed ? 'ndTo' : 'ndTip'));
    tip.setAttribute('role', 'status');
    el.append(box2('nd-top', bar, shut), board, box2('nd-foot', tip));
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
    else if (p.kind === 'acts') paintActs(w);
    else if (p.kind === 'name' || p.kind === 'keep' || p.kind === 'frame') paintName(w, p);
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
    if (['add', 'name', 'keep', 'frame'].includes(p.kind) && !K.phone()) w.querySelector('input').focus({ preventScroll: true });
    if (p.swap || !w.querySelector('input')) w.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }
  const openPop = (what, e) => {
    const r = (e.currentTarget || e.target).getBoundingClientRect();
    const o = el.getBoundingClientRect();
    const same = pop && pop.kind === what.kind && pop.f === what.f && pop.k === what.k;
    pop = same ? null : { ...what, x: r.left - o.left, y: r.bottom - o.top + 4, up: r.top - o.top - 4 };
    paintPop();
  };
  function openAdd(what, e, at) {
    const o = el.getBoundingClientRect();
    pop = { kind: 'add', ...what, ...(at || { x: (e?.clientX ?? o.left + o.width / 2) - o.left, y: (e?.clientY ?? o.top + 60) - o.top }) };
    paintPop();
  }
  // o menu do Blender: categorias de um lado, o que tem nela do outro. No
  // celular é sanfona. cats: [{ id, name, icon, els }], quick: fica por cima
  const openCat = { add: 'node', acts: 'ndsJoin' };
  function cascade(w, cats, key, quick = []) {
    const phone = K.phone();
    const col = mk('div', 'nd-cats');
    const box = phone ? col : mk('div', 'nd-all');
    w.classList.add(phone ? 'is-fold' : 'is-casc');
    if (quick.length) (col.append(box2('nd-quick', ...quick), mk('hr')));
    if (!cats.some((c) => c.id === openCat[key]) && !(phone && openCat[key] === null)) openCat[key] = phone ? null : cats[0]?.id;
    const heads = new Map();
    let inside = [];
    const show = (id) => {
      openCat[key] = id;
      for (const [c, b] of heads) b.setAttribute('aria-expanded', String(c.id === id));
      inside.forEach((e) => e.remove());
      const c = cats.find((x) => x.id === id);
      inside = c ? c.els() : [];
      phone ? c && heads.get(c).after(...inside) : (box.append(...inside), (box.scrollTop = 0));
      box.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
    };
    let soon = 0;
    for (const c of cats) {
      const b = mk('button', 'nd-cat');
      if (c.icon) b.innerHTML = c.icon;
      b.append(c.name);
      heads.set(c, b);
      b.addEventListener('click', () => show(phone && openCat[key] === c.id ? null : c.id));
      if (!phone) {
        // um respiro: cruzar na diagonal até a lista não troca a categoria
        b.addEventListener('pointerenter', () => ((soon = setTimeout(() => openCat[key] !== c.id && show(c.id), 110))));
        b.addEventListener('pointerleave', () => clearTimeout(soon));
        b.addEventListener('focus', () => openCat[key] !== c.id && show(c.id));
      }
      col.append(b);
    }
    show(openCat[key]);
    w.append(col);
    if (!phone) w.append(box);
    w.addEventListener('keydown', (e) => {
      const me = document.activeElement;
      const go = (el2) => el2 && (e.preventDefault(), e.stopPropagation(), el2.focus());
      const step = (all, d) => all[Math.max(0, Math.min(all.length - 1, all.indexOf(me) + d))];
      const left = [...col.querySelectorAll('.nd-opt, .nd-cat')];
      if (w.classList.contains('is-find')) return;
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d && left.includes(me)) go(d < 0 && me === left[0] ? w.querySelector('input') || me : step(left, d));
      else if (d === 1 && me === w.querySelector('input')) go(heads.get(cats.find((c) => c.id === openCat[key])) || left[0]);
      else if (d && !phone && box.contains(me)) go(step([...box.querySelectorAll('.nd-opt')], d));
      else if (e.key === 'ArrowRight' && me.matches('.nd-cat') && !phone) go(box.querySelector('.is-on') || box.querySelector('.nd-opt'));
      else if (e.key === 'ArrowLeft' && !phone && box.contains(me)) go(heads.get(cats.find((c) => c.id === openCat[key])));
    });
    return { box, show };
  }
  function paintAdd(w, p) {
    w.setAttribute('aria-label', tl(p.swap ? 'ndSwitch' : 'ndAdd'));
    if (p.swap) w.append(mk('b', 'nd-pop-name', tl('ndSwitch')));
    const find = mk('input', 'preset-name-input ph-text');
    find.type = 'search';
    find.placeholder = tl('find');
    find.setAttribute('aria-label', tl('find'));
    // quem não junta nada vem depois das contas
    const order = [...GROUPS].sort((a, b) => (b[0] === 'node') - (a[0] === 'node') || (b[0] === 'field') - (a[0] === 'field') || (b[0] === 'make') - (a[0] === 'make'));
    const own = p.swap ? [] : K.listMine();
    const mineEl = (x) => {
      const b = mk('button', 'nd-opt', x.name);
      b.addEventListener('click', () => ((pop = null), drop2(structuredClone(x.stack), p.src ?? picked(), p.at)));
      return b;
    };
    const fxEl = (e) => {
      const b = mk('button', 'nd-opt' + (p.swap && active()?.id === e.id ? ' is-on' : ''), nm(e.n));
      b.addEventListener('click', () => (p.swap ? swapFx(e.id) : create(e.id, p)));
      return b;
    };
    const cats = [
      ...(own.length ? [{ id: 'mine', name: tl('ndMine'), icon: K.groupIcon('mine'), els: () => own.map(mineEl) }] : []),
      ...order.map(([g, ...name]) => ({ id: g, name: nm(name), icon: K.groupIcon(g), els: () => Object.values(FX).filter((e) => e.g === g).map(fxEl) })),
    ];
    if (p.swap && active()) openCat.add = FX[active().id].g;
    w.append(find);
    const { box, show } = cascade(w, cats, 'add');
    const spare = K.phone() ? w.appendChild(mk('div', 'nd-all')) : box;
    spare.hidden = K.phone();
    // com busca as categorias saem e fica só o que bate
    const paint = () => {
      const q = plainWord(find.value.trim());
      w.classList.toggle('is-find', !!q);
      if (K.phone()) spare.hidden = !q;
      spare.replaceChildren();
      if (!q) return show(openCat.add);
      const kept = own.filter((x) => wordHit(plainWord(x.name), q));
      if (kept.length) spare.append(mk('p', 'nd-group', tl('ndMine')), ...kept.map(mineEl));
      // o que tem o nome escrito vem antes do que só é do mesmo assunto
      const rank = (e) => {
        const n = plainWord(nm(e.n));
        return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3;
      };
      const found = order.map(([g, ...name]) => [name, Object.values(FX).filter((e) => e.g === g && wordHit(fxWords(e, name), q)).sort((a, b) => rank(a) - rank(b))]).filter(([, hits]) => hits.length);
      for (const [name, hits] of found.sort((a, b) => rank(a[1][0]) - rank(b[1][0]))) spare.append(mk('p', 'nd-group', nm(name)), ...hits.map(fxEl));
      if (!spare.firstChild) spare.append(mk('p', 'nd-group', tl('noFind')));
      spare.querySelector('.nd-opt')?.classList.add('is-first');
    };
    find.addEventListener('input', paint);
    w.addEventListener('keydown', (e) => {
      if (!w.classList.contains('is-find')) return;
      const all = [...spare.querySelectorAll('.nd-opt')];
      const at = all.indexOf(document.activeElement);
      if (e.key === 'Enter' && at < 0 && all[0]) (e.preventDefault(), all[0].click());
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const to = at + (e.key === 'ArrowDown' ? 1 : -1);
        to < 0 ? find.focus() : all[Math.min(all.length - 1, to)]?.focus();
      }
    });
  }
  // desce até achar um vão: caixa nova nunca nasce em cima de outra
  function clear(spots) {
    const M = last;
    const all = [...M.pos.map((q, i) => [...q, M.boxes[i].h, M.boxes[i].w]), [...M.inPos, M.inH]];
    let dy = 0;
    for (let n = 0; n < 60; n++) {
      let more = 0;
      for (const [x, y, h] of spots)
        for (const q of all) if (q[0] < x + M.W + 12 && x < q[0] + (q[3] ?? M.W) + 12 && y + dy < q[1] + q[2] + 20 && y + dy + h + 20 > q[1]) more = Math.max(more, q[1] + q[2] + 24 - y - dy);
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
    const p = near === IN ? M.inPos : M.pos[M.list.indexOf(near)] || M.inPos;
    const spot = at ? [...at] : [p[0] + (to ? -1 : 1) * (M.W + 68), FX[id].born ? p[1] + 200 : p[1]];
    if (at && to) spot[0] -= M.W;
    spot[1] += clear([[...spot, 380]]);
    fx.xy = bare && !at ? undefined : spot.map(Math.round);
    if (!fx.xy) delete fx.xy;
    chosen = null;
    team.clear();
    K.setOpenFx(fx);
    K.track(id);
    if (id === 'clock') K.animate();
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
  // espia a caixa na saída; de novo, volta quem estava
  const see = () => {
    let now = picked();
    if (now === IN) return;
    const list = row();
    const end = list[outOf(list)];
    if (now === end) {
      if (!was || was === end || !list.includes(was)) return;
      now = was;
    }
    was = end;
    edit((all) => all.forEach((f) => (f === now ? (f.o = true) : delete f.o)));
  };
  // ---- juntar, soltar, trocar ----
  const chain = () => {
    const all = byX(chosenAll());
    if (all.length < 2) return K.toast(tl('ndTwo'));
    last.keepPlaces();
    edit((list) => {
      for (let k = 1; k < all.length; k++) {
        const ok = link(list, all[k], bestPort(all[k - 1], all[k]), all[k - 1]);
        if (ok !== true) return ok;
      }
    });
  };
  // três ou mais entram em fila: a segunda na primeira, a terceira no resultado
  const mixTwo = (id, over, two) => () => {
    const all = two || byX(chosenAll());
    if (all.length < 2) return K.toast(tl('ndTwo'));
    if (S.stack.length + all.length - 1 > MAX_STACK) return K.toast(tl('fxFull'));
    const at = (f) => last.pos[last.list.indexOf(f)];
    last.keepPlaces();
    const made = all.slice(1).map(() => makeFx(id, over));
    const x = Math.max(...all.map((f) => at(f)[0])) + last.W + 68;
    const y = Math.min(...all.map((f) => at(f)[1]));
    const spots = made.map((_, k) => [x + k * (last.W + 68), y]);
    const down = clear(spots.map((s) => [...s, 380]));
    made.forEach((f, k) => (f.xy = [spots[k][0], spots[k][1] + down].map(Math.round)));
    team.clear();
    chosen = null;
    K.setOpenFx(made.at(-1));
    edit((list) => {
      const end = list.find((f) => f.o);
      made.forEach((fx, k) => {
        const a = k ? made[k - 1] : all[0];
        grow(list, fx, a);
        link(list, fx, 'i', a);
        link(list, fx, 'j', all[k + 1]);
      });
      list.forEach((f) => delete f.o);
      (!end || all.includes(end) || made.includes(end) ? made.at(-1) : end).o = true;
    });
    requestAnimationFrame(() => reveal(made.at(-1)));
  };
  // ---- o que o Node Wrangler põe no Blender ----
  const active = () => (picked() === IN ? null : picked());
  const room = (n) => S.stack.length + n <= MAX_STACK || void K.toast(tl('fxFull'));
  const lazy = (a, b, mix) => {
    if (a === b || b === IN) return;
    if (mix && a !== IN) return mixTwo('blend', undefined, [a, b])();
    last.keepPlaces();
    edit((list) => link(list, b, bestPort(a, b), a));
  };
  // um lado do menu de cada escolhida: modo de mistura, conta, tipo
  const turn = (d) => {
    const all = chosenAll().filter((f) => FX[f.id].p.some((p) => p.t === 's'));
    if (!all.length) return;
    let word = '';
    for (const f of all) {
      const i = FX[f.id].p.findIndex((p) => p.t === 's');
      const { opts } = FX[f.id].p[i];
      f.v[i] = (f.v[i] + d + opts.length) % opts.length;
      word = nm(opts[f.v[i]]);
    }
    K.toast(word);
    K.done();
  };
  const force = (f) => {
    const P = FX[f.id].p;
    for (const k of ['mix', 'amt']) if (P.some((p) => p.k === k && p.t === 'r')) return P.findIndex((p) => p.k === k);
    return P.findIndex((p) => 'rn'.includes(p.t));
  };
  // d em centésimos do slider; to põe num dos lados
  const push = (d, to) => {
    let word = '';
    for (const f of chosenAll()) {
      const i = force(f);
      const p = FX[f.id].p[i];
      if (!p) continue;
      const v = to === undefined ? f.v[i] + Math.sign(d) * Math.max(p.step || 1, Math.round((p.max - p.min) * Math.abs(d)) / 100) : to ? p.max : Math.max(0, p.min);
      f.v[i] = Math.min(p.max, Math.max(p.min, Math.round(v / (p.step || 1)) * (p.step || 1)));
      word = `${nm(p.n)}: ${f.v[i]}`;
    }
    if (word) (K.toast(word), K.done());
  };
  const dressAll = () => {
    const a = active();
    const rest = chosenAll().filter((f) => f !== a);
    if (!a || !rest.length) return K.toast(tl('ndTwo'));
    rest.forEach((f) => dress(a, f));
    K.toast(tl('ndDressed').replace('{n}', titleOf(a)));
    K.done();
  };
  const bareName = () => {
    const all = chosenAll().filter((f) => f.nk);
    all.forEach((f) => delete f.nk);
    if (all.length) (last.keepPlaces(), K.done());
  };
  const reset = () => {
    const all = chosenAll();
    if (!all.length) return;
    for (const f of all) {
      const g = makeFx(f.id);
      dress(g, f);
    }
    K.toast(tl('ndReseted'));
    K.done();
  };
  const switchTo = () => {
    if (!chosenAll().length) return;
    const b = el.querySelector(`.nd-box[data-i="${last.list.indexOf(active())}"] .nd-name`);
    pop = null;
    openPop({ kind: 'add', swap: true }, { target: b || last.board });
  };
  const swapFx = (id) => {
    const all = chosenAll();
    pop = null;
    last.keepPlaces();
    edit((list) => {
      const made = all.map((f) => become(f, id));
      const out = list.map((f) => (all.includes(f) ? made[all.indexOf(f)] : f));
      team = new Set(made.length > 1 ? made : []);
      chosen = null;
      K.setOpenFx(made.at(-1));
      return out;
    });
  };
  // um ruído já ligado no controle principal: pronto pra mexer
  const feed = () => {
    const f = active();
    if (!f) return;
    const port = isSecond(f) ? 'j' : 'm:' + startOf(f);
    create(port[0] === 'm' || !FX[f.id].needs ? 'noise' : 'map', { to: f, port });
  };
  const sweep = () => {
    const list = row();
    const shape = freeze(structuredClone(list));
    const gone = unused(shape).map((f) => list[shape.indexOf(f)]);
    if (!gone.length) return K.toast(tl('ndAllUsed'));
    team.clear();
    chosen = null;
    last.keepPlaces();
    edit((all) => all.filter((f) => !gone.includes(f)));
    K.toast(tl('ndSwept').replace('{n}', gone.length));
  };
  // deitadas ficam numa linha; em pé, numa coluna. O espaço fica igual
  const align = () => {
    const ids = (chosenAll().length > 1 ? chosenAll() : row()).map((f) => last.list.indexOf(f));
    if (ids.length < 2) return;
    const { pos, boxes } = last;
    const span = (k) => Math.max(...ids.map((i) => pos[i][k])) - Math.min(...ids.map((i) => pos[i][k]));
    const k = span(0) >= span(1) ? 0 : 1;
    ids.sort((a, b) => pos[a][k] - pos[b][k]);
    const line = pos[ids[0]][1 - k];
    let at = pos[ids[0]][k];
    for (const i of ids) {
      pos[i][k] = at;
      // o ponto de passagem é baixinho: alinha pelo fio, não pelo canto
      pos[i][1 - k] = line;
      at += (k ? boxes[i].h : boxes[i].w) + (k ? 24 : 68);
    }
    last.keepPlaces();
    K.done();
  };
  const near1 = (d) => () => {
    const all = chosenAll();
    const list = row();
    const shape = freeze(structuredClone(list));
    const got = beside(shape, all.map((f) => shape[list.indexOf(f)]), d).map((f) => list[shape.indexOf(f)]);
    if (!got.length) return;
    team = new Set(got.length > 1 ? got : []);
    mark(got.at(-1));
  };
  const relay = () => {
    const all = chosenAll().filter((f) => !FX[f.id].pass);
    if (!all.length || !room(all.length)) return;
    last.keepPlaces();
    edit((list) => {
      for (const f of all) {
        const p = makeFx('pass');
        const i = last.list.indexOf(f);
        p.n = Math.random().toString(36).slice(2, 7);
        p.xy = [last.pos[i][0] + last.boxes[i].w + 12, last.pos[i][1]].map(Math.round);
        after(list, f, p);
        list.push(p);
      }
    });
  };
  const fan = () => {
    const a = active();
    const rest = byX(chosenAll()).filter((f) => f !== a);
    if (!a || !rest.length) return K.toast(tl('ndTwo'));
    last.keepPlaces();
    edit((list) => {
      for (const f of rest) {
        const ok = link(list, f, bestPort(a, f), a);
        if (ok !== true) return ok;
      }
    });
  };
  const pullOff = () => {
    const all = chosenAll();
    if (all.length) (last.keepPlaces(), edit((list) => all.forEach((f) => detach(list, f))));
  };
  const swapIn = () => {
    const f = picked();
    if (f === IN || !isSecond(f)) return K.toast(tl('ndNoSwap'));
    edit(() => {
      const i = f.i;
      f.i = f.j || IN;
      f.j = i;
    });
  };
  const pullOut = () => {
    const all = chosenAll();
    if (all.length) (last.keepPlaces(), edit((list) => all.forEach((f) => free(list, f))));
  };
  const everyone = () => ((team = new Set(row())), row().length && mark(row().at(-1)), paintPick());
  const noOne = () => (team.clear(), (chosen = IN), paintPick());
  const tree = () => {
    const now = picked();
    if (now === IN) return;
    const list = row();
    const shape = freeze(structuredClone(list));
    team = new Set(linked(shape, shape[list.indexOf(now)]).map((f) => list[shape.indexOf(f)]));
    paintPick();
  };
  // ---- moldura, apelido e caixas guardadas ----
  const frame = () => {
    const all = chosenAll();
    if (!all.length) return;
    const id = Math.random().toString(36).slice(2, 7);
    last.keepPlaces();
    all.forEach((f) => (f.fr = [id, '', 0]));
    K.done();
    const b = el.querySelector(`[data-fr="${id}"]`);
    if (b) openPop({ kind: 'frame', id }, { target: b });
  };
  const popAt = (kind) => {
    const f = picked();
    if (f === IN) return;
    const b = el.querySelector(`.nd-box[data-i="${last.list.indexOf(f)}"] .nd-name`);
    pop = null;
    openPop({ kind, f }, { target: b });
  };
  function paintName(w, p) {
    const all = p.kind === 'keep' ? chosenAll() : p.kind === 'frame' ? row().filter((f) => f.fr?.[0] === p.id) : [p.f];
    const word = tl(p.kind === 'keep' ? 'ndKeepName' : p.kind === 'frame' ? 'ndFrameName' : 'ndNick');
    w.setAttribute('aria-label', word);
    const input = mk('input', 'preset-name-input ph-text');
    input.maxLength = 40;
    input.setAttribute('aria-label', word);
    input.value = p.kind === 'keep' ? '' : p.kind === 'frame' ? all[0]?.fr[1] || '' : p.f.nk || '';
    input.placeholder = p.kind === 'name' ? nm(FX[p.f.id].n) : '';
    let done = false;
    const go = () => {
      if (done) return;
      const s = input.value.trim();
      if (p.kind === 'keep') {
        if (!s) return input.focus();
        done = true;
        pop = null;
        const own = take(row(), all);
        own.forEach((f, k) => (f.xy = last.pos[last.list.indexOf(row().filter((x) => all.includes(x))[k])].map(Math.round)));
        K.toast(K.saveMine(s, own) ? tl('ndKept').replace('{n}', s) : tl('saveFxNo'));
        return paintPop();
      }
      done = true;
      pop = null;
      if (p.kind === 'frame') all.forEach((f) => (f.fr = [f.fr[0], s, f.fr[2]]));
      else if (s) p.f.nk = s;
      else delete p.f.nk;
      last.keepPlaces();
      K.done();
    };
    input.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), go()));
    w.append(mk('b', 'nd-pop-name', word), input);
    if (p.kind === 'frame') {
      const tones = mk('div', 'nd-tones');
      FRAMES.forEach((c, i) => {
        const b = mk('button', 'nd-dot' + (all[0]?.fr[2] === i ? ' is-on' : ''));
        b.style.setProperty('--tone', c);
        b.setAttribute('aria-label', `${tl('ndTone')} ${i + 1}`);
        b.addEventListener('click', () => {
          all.forEach((f) => (f.fr = [f.fr[0], input.value.trim(), i]));
          last.keepPlaces();
          K.done();
        });
        tones.append(b);
      });
      const off = mk('button', 'nd-act', tl('ndUnframe'));
      off.addEventListener('click', () => ((done = true), (pop = null), last.keepPlaces(), all.forEach((f) => delete f.fr), K.done()));
      w.append(tones, off);
    }
    const ok = mk('button', 'nd-act is-main', tl('keep'));
    ok.addEventListener('click', go);
    w.append(ok);
  }
  // ---- copiar e colar: valem entre peças e entre abas do navegador ----
  function copy() {
    const all = chosenAll();
    if (!all.length) return null;
    const list = row();
    const own = take(list, all);
    const src = list.filter((f) => all.includes(f));
    own.forEach((f, k) => (f.xy = last.pos[last.list.indexOf(src[k])].map(Math.round)));
    clip = CLIP + JSON.stringify(own);
    return clip;
  }
  const paste = (text = clip, at = spotNow()) => {
    if (!text?.startsWith(CLIP)) return false;
    try {
      const own = cleanStack(JSON.parse(text.slice(CLIP.length)));
      if (own.length) drop2(own, IN, at);
    } catch {}
    return true;
  };
  // põe um grupo de caixas no quadro. from alimenta as pontas soltas
  function drop2(own, from, at) {
    if (S.stack.length + own.length > MAX_STACK) return (paintPop(), K.toast(tl('fxFull')));
    const M = last;
    const bare = !M.list.length;
    M.keepPlaces();
    freeze(own);
    const spot = places(own);
    own.forEach((f, i) => (f.xy ||= [spot[i][0] * (M.W + 68), spot[i][1] * 420]));
    const [x0, y0] = [Math.min(...own.map((f) => f.xy[0])), Math.min(...own.map((f) => f.xy[1]))];
    const near = from === IN ? M.inPos : M.pos[M.list.indexOf(from)];
    const [x, y] = at || [near[0] + M.W + 68, near[1]];
    own.forEach((f) => (f.xy = [Math.round(f.xy[0] - x0 + x), Math.round(f.xy[1] - y0 + y)]));
    const down = clear(own.map((f) => [...f.xy, 380]));
    own.forEach((f) => (f.xy[1] += down));
    const sink = own.find((f) => f.o) || own.at(-1);
    chosen = null;
    team = new Set(own.length > 1 ? own : []);
    K.setOpenFx(sink);
    edit((list) => {
      const end = list.find((f) => f.o);
      put(list, own, from);
      if (!bare && end && end !== from) return;
      if (end) delete end.o;
      sink.o = true;
    });
    requestAnimationFrame(() => reveal(sink));
  }
  // ---- G: as caixas seguem o mouse até clicar ----
  function grab() {
    const ids = chosenAll().map((f) => last.list.indexOf(f));
    if (!ids.length || !inside()) return;
    const [sx, sy] = mouse;
    const p0 = ids.map((k) => [...last.pos[k]]);
    const M = last;
    const move = (e) => (M.carry(ids, p0, (e.clientX - sx) / view.z, (e.clientY - sy) / view.z), (mouse = [e.clientX, e.clientY]));
    const end = (keep) => {
      removeEventListener('pointermove', move, true);
      removeEventListener('pointerdown', down, true);
      setTimeout(() => (held = null));
      if (keep) (M.keepPlaces(), K.done());
      else M.carry(ids, p0, 0, 0);
    };
    const down = (e) => (e.preventDefault(), e.stopImmediatePropagation(), end(e.button === 0));
    held = end;
    addEventListener('pointermove', move, true);
    addEventListener('pointerdown', down, true);
  }
  // aproxima até caber só o que está escolhido
  function zoomTo() {
    const ids = chosenAll().map((f) => last.list.indexOf(f));
    if (!ids.length) return last.fit();
    const [bw, bh] = [last.board.clientWidth, last.board.clientHeight];
    const x0 = Math.min(...ids.map((i) => last.pos[i][0])) - 24;
    const y0 = Math.min(...ids.map((i) => last.pos[i][1])) - 24;
    const x1 = Math.max(...ids.map((i) => last.pos[i][0] + last.boxes[i].w)) + 24;
    const y1 = Math.max(...ids.map((i) => last.pos[i][1] + last.boxes[i].h)) + 24;
    view.z = Math.min(1.4, Math.max(0.2, Math.min(bw / (x1 - x0), bh / (y1 - y0))));
    view.x = (bw - (x1 + x0) * view.z) / 2;
    view.y = (bh - (y1 + y0) * view.z) / 2;
    last.show();
  }
  // tudo que dá pra fazer com o que está escolhido, com a tecla do lado
  // nome, tecla, o que faz, quantas caixas pede
  const ACTS = [
    ['ndAdd', 'Shift A', () => openAdd({ at: spotNow() }, mouseHere()), 0],
    ['ndsJoin'],
    ['ndLink', 'F', chain, 2],
    ['ndMix2', `${CTRL} 0`, mixTwo('blend'), 2],
    ['ndAdd2', `${CTRL} +`, mixTwo('math', { how: 1 }), 2],
    ['ndSub2', `${CTRL} -`, mixTwo('math', { how: 2 }), 2],
    ['ndMul2', `${CTRL} *`, mixTwo('math', { how: 0 }), 2],
    ['ndDiv2', `${CTRL} /`, mixTwo('math', { how: 3 }), 2],
    ['ndMin2', `${CTRL} ,`, mixTwo('math', { how: 5 }), 2],
    ['ndMax2', `${CTRL} .`, mixTwo('math', { how: 6 }), 2],
    ['ndFeed', 'T', feed, 1],
    ['ndsWire'],
    ['ndSwap', 'Alt S', swapIn, 1],
    ['ndFan', 'K', fan, 2],
    ['ndRelay', '/', relay, 1],
    ['ndOff', 'Alt Shift D', pullOff, 1],
    ['ndFree', tl('ndAltDrag'), pullOut, 1],
    ['ndsTune'],
    ['ndSwitch', 'Shift S', switchTo, 1],
    ['ndNext', `Alt ${UP}`, () => turn(1), 1],
    ['ndStrong', `Alt ${RIGHT}`, () => push(10), 1],
    ['ndWeak', `Alt ${LEFT}`, () => push(-10), 1],
    ['ndDress', 'Shift C', dressAll, 2],
    ['ndReset', 'R', reset, 1],
    ['on', 'M', () => mute(), 1],
    ['ndSee', 'O', see, 1],
    ['ndsBox'],
    ['ndCopy', `${CTRL} C`, () => (copy(), navigator.clipboard?.writeText(clip).catch(() => {}), K.toast(tl('ndCopied'))), 1],
    ['ndPaste', `${CTRL} V`, () => paste(), 0],
    ['ndTwin', 'Shift D', () => twin(), 1],
    ['ndLoose', `${CTRL} Shift D`, () => loose(), 1],
    ['ndGrab', 'G', grab, 1],
    ['ndFoldAll', 'H', () => chosenAll().length && fold(chosenAll()), 1],
    ['ndNick', 'F2', () => popAt('name'), 1],
    ['ndBare', 'Alt L', bareName, 1],
    ['ndFrameIt', `${CTRL} J`, frame, 1],
    ['ndKeep', `${CTRL} G`, () => popAt('keep'), 1],
    ['ndCut', 'X', () => cut(), 1],
    ['ndsPick'],
    ['ndEvery', 'A', everyone, 0],
    ['ndTree', 'L', tree, 1],
    ['ndBefore', '[', near1(-1), 1],
    ['ndAfter', ']', near1(1), 1],
    ['ndsTidy'],
    ['ndAlign', 'Shift =', align, 0],
    ['ndTidy', '', () => (row().forEach((f) => delete f.xy), (S.ndAt = null), (view.set = false), K.done()), 0],
    ['ndSweep', 'Alt X', sweep, 0],
    ['ndZoom', '.', zoomTo, 1],
    ['ndFit', 'Home', () => last.fit(), 0],
  ];
  function openActs(e, under) {
    const o = el.getBoundingClientRect();
    const r = e.currentTarget?.getBoundingClientRect?.();
    if (pop?.kind === 'acts' && under) return ((pop = null), paintPop());
    pop = { kind: 'acts', x: (under ? r.left : e.clientX) - o.left, y: (under ? r.bottom + 6 : e.clientY) - o.top };
    paintPop();
  }
  function paintActs(w) {
    w.setAttribute('aria-label', tl('ndActs'));
    const n = chosenAll().length;
    const cats = [];
    const quick = [];
    let head = null;
    for (const [word, key, run, min] of ACTS) {
      if (!run) {
        cats.push((head = { id: word, name: tl(word), list: [] }));
        continue;
      }
      if (K.phone() && ['ndGrab'].includes(word)) continue;
      if (n < min || (word === 'ndPaste' && !clip) || (word === 'ndBare' && !chosenAll().some((f) => f.nk)) || (word === 'ndSwap' && (picked() === IN || !isSecond(picked())))) continue;
      const b = mk('button', 'nd-opt', tl(word));
      if (!K.phone() && key) b.append(mk('kbd', '', key));
      b.addEventListener('click', () => ((pop = null), paintPop(), run()));
      (!head || ['ndSwitch', 'on', 'ndTwin', 'ndCut'].includes(word) ? quick : head.list).push(b);
    }
    cascade(w, cats.filter((c) => c.list.length).map((c) => ({ ...c, els: () => c.list })), 'acts', quick);
    if (!K.phone()) w.append(mk('p', 'nd-tip', tl('ndMouse').replaceAll('Ctrl', CTRL)));
  }
  // a cópia entra logo depois, já ligada, e o que vinha na frente abre espaço
  const twin = () => {
    const all = chosenAll();
    if (!all.length) return;
    if (S.stack.length + all.length > MAX_STACK) return K.toast(tl('fxFull'));
    const M = last;
    const at = (f) => M.list.indexOf(f);
    const group = M.list.filter((f) => all.includes(f));
    M.keepPlaces();
    const probe = freeze(structuredClone(M.list));
    if (!chainCopy(probe, group.map((f) => probe[at(f)]))) return loose();
    const x0 = Math.min(...group.map((f) => f.xy[0]));
    const x1 = Math.max(...group.map((f) => f.xy[0] + M.boxes[at(f)].w));
    const dx = x1 - x0 + 68;
    edit((list) => {
      const made = chainCopy(list, group);
      const after = new Set(made.flatMap((c) => downstream(list, c)).filter((f) => !made.includes(f)));
      made.forEach((c, k) => (c.xy = [group[k].xy[0] + dx, group[k].xy[1]]));
      const push = x1 + dx + 68 - Math.min(...[...after].map((f) => f.xy[0]), ...(S.ndAt?.out ? [S.ndAt.out[0]] : []));
      if (push > 0 && Number.isFinite(push)) {
        after.forEach((f) => (f.xy[0] += push));
        if (S.ndAt?.out) S.ndAt = { ...S.ndAt, out: [S.ndAt.out[0] + push, S.ndAt.out[1]] };
      }
      // quem não está no caminho pode ocupar o lugar: a cópia desce até caber
      const rest = [...M.list.filter((f) => !group.includes(f) && !after.has(f)).map((f) => [...f.xy, M.boxes[at(f)].w, M.boxes[at(f)].h]), [...M.inPos, M.W, M.inH]];
      for (let n = 0; n < 40; n++) {
        const hit = rest.find(([x, y, w, h]) => made.some((c, k) => c.xy[0] < x + w + 12 && x < c.xy[0] + M.boxes[at(group[k])].w + 12 && c.xy[1] < y + h + 12 && y < c.xy[1] + M.boxes[at(group[k])].h + 12));
        if (!hit) break;
        const low = hit[1] + hit[3] + 24 - Math.min(...made.map((c) => c.xy[1]));
        made.forEach((c) => (c.xy[1] += low));
      }
      team = new Set(made.length > 1 ? made : []);
      chosen = null;
      K.setOpenFx(made.at(-1));
    });
    requestAnimationFrame(() => picked() !== IN && reveal(picked()));
  };
  // como no Blender: cópia do lado, recebendo dos mesmos lugares, presa no mouse
  const looseGrab = () => {
    const held2 = inside();
    loose(held2);
    if (held2) grab();
  };
  const loose = (still) => {
    const all = chosenAll();
    if (!all.length) return;
    if (S.stack.length + all.length > MAX_STACK) return K.toast(tl('fxFull'));
    last.keepPlaces();
    const made = new Map();
    edit((list) => {
      const end = list.find((f) => f.o);
      const order = list.filter((f) => all.includes(f));
      // presa no mouse não precisa achar vão: a pessoa vai largar onde quiser
      const down = still === true ? 0 : clear(order.map((f) => [f.xy[0] + 40, f.xy[1] + 60, last.boxes[last.list.indexOf(f)].h]));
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
    // com Alt, o Mac troca a letra por um símbolo: vale a tecla
    const code = e.altKey && /^(Key|Digit)(.)$/.exec(e.code || '');
    const k = code ? code[2].toLowerCase() : e.key.toLowerCase();
    if (held && e.key === 'Escape') return (e.preventDefault(), e.stopImmediatePropagation(), held(false));
    if (e.ctrlKey || e.metaKey) {
      const two = { 0: mixTwo('blend'), ')': mixTwo('blend'), '+': mixTwo('math', { how: 1 }), '=': mixTwo('math', { how: 1 }), '-': mixTwo('math', { how: 2 }), '*': mixTwo('math', { how: 0 }), 8: mixTwo('math', { how: 0 }), '/': mixTwo('math', { how: 3 }), ',': mixTwo('math', { how: 5 }), '.': mixTwo('math', { how: 6 }) }[k];
      const run = two ? team.size > 1 && two : { j: frame, g: () => popAt('keep'), a: everyone }[k];
      if (run) return (e.preventDefault(), e.stopImmediatePropagation(), run());
      // aqui Ctrl+C copia caixas, não a imagem: o navegador manda o evento de copiar
      if (['c', 'x', 'v'].includes(k) && ours(e)) return e.stopImmediatePropagation();
      if (k === 'd') (e.preventDefault(), e.stopImmediatePropagation(), e.shiftKey ? looseGrab() : twin());
      return;
    }
    const onSlider = e.target.closest?.('[role=slider]') && ['home', 'end'].includes(k);
    const fine = e.shiftKey ? 1 : 10;
    const run = e.altKey ? (e.shiftKey && k === 'd' ? pullOff : { s: swapIn, a: noOne, l: bareName, x: sweep, arrowup: () => turn(1), arrowdown: () => turn(-1), arrowright: () => push(fine), arrowleft: () => push(-fine), 0: () => push(0, 0), 1: () => push(0, 1) }[k]) : onSlider ? null : e.shiftKey ? { a: () => openAdd({ at: spotNow() }, mouseHere()), d: twin, s: switchTo, c: dressAll, p: frame, '+': align, '=': align, '?': relay }[k] : { r: reset, t: feed, k: fan, '/': relay, '[': near1(-1), ']': near1(1), m: mute, x: cut, delete: cut, backspace: cut, h: () => chosenAll().length && fold(chosenAll()), home: () => last.fit(), o: see, a: everyone, f: chain, g: grab, l: tree, f2: () => popAt('name'), '.': zoomTo }[k];
    // as letras das ferramentas da imagem não valem aqui
    if (!run) return void (/^[a-z]$/.test(k) && e.stopImmediatePropagation());
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat || (e.altKey && k.startsWith('arrow'))) run();
  }
  const inside = () => {
    const r = last.board.getBoundingClientRect();
    return mouse && mouse[0] > r.left && mouse[0] < r.right && mouse[1] > r.top && mouse[1] < r.bottom;
  };
  const mouseHere = () => (inside() ? { clientX: mouse[0], clientY: mouse[1] } : null);
  const spotNow = () => (inside() ? last.xy(mouseHere()) : undefined);
  const onAway = (e) => {
    if (!pop || !el.isConnected || e.target.closest?.('.nd-pop, .control-select-panel, .nd-line, .nd-frame-name, .nd-acts, .nd-wave, .nd-add, [aria-modal=true], dialog')) return;
    pop = null;
    paintPop();
  };
  const ours = (e) => el.isConnected && K.isOpen() && (inside() || el.contains(document.activeElement)) && !e.target.closest?.('input, textarea, select, [contenteditable]') && !document.querySelector('dialog[open], [aria-modal=true]') && (getSelection()?.isCollapsed ?? true);
  const onClip = (e) => {
    if (!ours(e)) return;
    if (e.type === 'paste') {
      const text = e.clipboardData?.getData('text/plain');
      if (text?.startsWith(CLIP)) (e.preventDefault(), e.stopImmediatePropagation(), paste(text));
      return;
    }
    const text = copy();
    if (!text) return;
    e.clipboardData.setData('text/plain', text);
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'cut') cut();
    else K.toast(tl('ndCopied'));
  };
  for (const n of ['copy', 'cut', 'paste']) document.addEventListener(n, onClip, true);
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('pointerdown', onAway, true);
  return {
    el, build, picked,
    branched: () => branched(row()),
    refit: () => ((view.set = false), (pop = null), team.clear()),
    pickIn: (v) => (chosen = v ? IN : null),
    destroy: () => (['copy', 'cut', 'paste'].forEach((n) => document.removeEventListener(n, onClip, true)), document.removeEventListener('keydown', onKey, true), document.removeEventListener('pointerdown', onAway, true)),
  };
}
