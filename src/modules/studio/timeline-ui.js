// A linha do tempo na tela: cada controle animado é uma pista, com os pontos
// em cima. Mexer num controle que já tem pista grava um ponto no lugar da agulha.
import { valueAt, putKey, roundTo, LAYER_MOVES, EASES } from './timeline.js';
import { FX, paramIndex } from './effects.js';
import { canMod } from './modulate.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton } from '../../ui/controls/button.js';

export function createTimeline(K) {
  const { S, eng, tl, nm } = K;
  const el = document.createElement('div');
  el.className = 'ph-time';
  let known = new WeakMap(); // o último valor que a linha do tempo pôs em cada controle
  let chosen = null; // { o, k, t }
  let raf = 0;
  const isFx = (o) => !!o.v;
  const get = (o, k) => (isFx(o) ? o.v[paramIndex(o.id, k)] : o[k]);
  const put = (o, k, v) => (isFx(o) ? (o.v[paramIndex(o.id, k)] = v) : (o[k] = v));
  const spec = (o, k) => {
    if (!isFx(o)) {
      const [min, max, step, unit] = LAYER_MOVES[k];
      return { min, max, step, unit, label: tl('m_' + k) };
    }
    const p = FX[o.id].p[paramIndex(o.id, k)];
    return { min: p.min, max: p.max, step: p.step, unit: p.unit || '', label: nm(p.n) };
  };
  const owners = () => [...S.layers, ...S.stack];
  const tracks = () => owners().flatMap((o) => Object.keys(o.a || {}).map((k) => ({ o, k, keys: o.a[k] })));
  const note = (o, k, v) => known.set(o, { ...known.get(o), [k]: v });
  const has = () => tracks().length > 0;
  // os controles mostram o valor do instante da agulha
  function sync() {
    const pos = eng.pos();
    for (const { o, k, keys } of tracks()) {
      const v = roundTo(valueAt(keys, pos, S.loop), spec(o, k).step);
      put(o, k, v);
      note(o, k, v);
    }
  }
  // chamado antes de cada redesenho: o que a mão mudou vira ponto
  function catchEdits() {
    let hit = false;
    for (const { o, k, keys } of tracks()) {
      const was = known.get(o)?.[k];
      const now = get(o, k);
      if (was !== undefined && Math.abs(now - was) > spec(o, k).step / 2) {
        if (!hit && eng.moves()) K.hold(true);
        hit = true;
        o.a[k] = putKey(keys, eng.pos() * 1000, now);
      }
      note(o, k, get(o, k));
    }
    if (hit) (sync(), paintKeys());
    return hit;
  }
  function addTrack(o, k) {
    if (eng.moves()) K.hold(true);
    // animar um controle já liga o movimento: o vídeo tem que andar
    if (!S.motion) (K.hold(true), (S.motion = true));
    if (o.a?.[k]) sync();
    o.a = { ...o.a, [k]: putKey(o.a?.[k] || [], eng.pos() * 1000, get(o, k)) };
    note(o, k, get(o, k));
    chosen = null;
    K.update();
    K.buildSidebar();
    K.record();
  }
  function dropTrack(o, k) {
    o.a = { ...o.a };
    delete o.a[k];
    chosen = null;
    K.update();
    K.buildSidebar();
    K.record();
  }
  function seek(pos) {
    K.hold(true);
    eng.seek(pos);
    sync();
    K.update();
    paintHead();
  }
  const secs = () => Math.round(eng.secs() * 10) / 10;
  let clock = null;
  function paintHead() {
    const pos = eng.pos();
    el.style.setProperty('--at', pos.toFixed(4));
    if (clock) clock.textContent = `${(pos * eng.secs()).toFixed(1)} / ${secs()} ${tl('secU')}`;
  }
  function run() {
    cancelAnimationFrame(raf);
    const step = () => {
      if (!el.isConnected || !K.here()) return;
      if (eng.moves()) paintHead();
      raf = requestAnimationFrame(step);
    };
    // no próximo quadro: no celular a linha do tempo ainda não entrou na tela, e o relógio morria aqui
    raf = requestAnimationFrame(step);
  }
  const drag = (node, go, end) =>
    node.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      e.stopPropagation();
      node.setPointerCapture(e.pointerId);
      const lane = node.closest('.ph-lane') || node;
      const at = (ev) => {
        const r = lane.getBoundingClientRect();
        return Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      };
      go(at(e), true);
      const mv = (ev) => go(at(ev), false);
      const up = () => (node.removeEventListener('pointermove', mv), end?.());
      node.addEventListener('pointermove', mv);
      node.addEventListener('lostpointercapture', up, { once: true });
    });
  const div = (cls, ...kids) => {
    const d = document.createElement('div');
    d.className = cls;
    d.append(...kids.filter(Boolean));
    return d;
  };
  let lanes = [];
  function paintKeys() {
    for (const x of lanes) {
      const keys = x.o.a?.[x.k];
      if (!keys) continue;
      x.lane.querySelectorAll('.ph-key').forEach((b) => b.remove());
      keys.forEach((key) => {
        const b = document.createElement('button');
        b.type = 'button';
        const on = chosen && chosen.o === x.o && chosen.k === x.k && chosen.t === key[0];
        b.className = 'ph-key' + (on ? ' is-on' : '');
        b.style.left = key[0] / 10 + '%';
        const s = spec(x.o, x.k);
        b.title = `${s.label}: ${key[1]}${s.unit}, ${((key[0] / 1000) * eng.secs()).toFixed(1)} ${tl('secU')}`;
        b.setAttribute('aria-label', b.title);
        let moved = false;
        drag(
          b,
          (pos, first) => {
            if (first) {
              moved = false;
              chosen = { o: x.o, k: x.k, t: key[0] };
              return;
            }
            const t = Math.round(pos * 1000);
            if (!moved && Math.abs(t - key[0]) < 6) return;
            moved = true;
            if (x.o.a[x.k].some((q) => q !== key && Math.abs(q[0] - t) < 7)) return;
            key[0] = chosen.t = t;
            x.o.a[x.k] = [...x.o.a[x.k]].sort((p, q) => p[0] - q[0]);
            b.style.left = t / 10 + '%';
            sync();
            K.update();
          },
          () => (moved || seek(key[0] / 1000), K.buildSidebar(), K.record())
        );
        x.lane.append(b);
      });
    }
  }
  function build() {
    const layer = K.layer();
    const fx = K.openFx();
    const play = K.iconBtn(eng.moves() ? 'pause' : 'play', tl(eng.moves() ? 'pause' : 'play'), () => {
      const go = !eng.moves();
      if (go) S.motion = true;
      K.hold(!go);
      if (!go) sync();
      K.update();
      K.buildSidebar();
    });
    clock = document.createElement('output');
    clock.className = 'ph-clock';
    const opts = [
      { value: '', label: tl('tlAdd') },
      ...Object.keys(LAYER_MOVES).map((k) => ({ value: 'l:' + k, label: tl('m_' + k), group: K.nameOf(layer) })),
      ...(fx ? FX[fx.id].p.filter(canMod).map((p) => ({ value: 'f:' + p.k, label: nm(p.n), group: nm(FX[fx.id].n) })) : []),
    ];
    const add = K.select({ label: tl('tlAdd'), options: opts, value: '', onChange: (v) => v && addTrack(v[0] === 'l' ? layer : fx, v.slice(2)) });
    const head = div(
      'ph-time-head',
      play,
      clock,
      add,
      createStepper({ label: tl('tlSecs'), min: 1, max: 30, step: 1, formatValue: (v) => `${v} ${tl('secU')}`, value: Math.min(30, Math.max(1, Math.round(eng.secs()))), onChange: (v) => ((S.secs = v), K.update(), paintHead()) }).el,
      createToggleSwitch({ label: tl('tlLoop'), value: S.loop, onChange: (v) => ((S.loop = v), K.update()) }).el
    );
    const ruler = div('ph-lane ph-ruler');
    ruler.title = tl('tlSeek');
    drag(ruler, seek, () => K.buildSidebar());
    const rows = div('ph-rows', div('ph-row-t', div('ph-row-n', ''), ruler));
    lanes = tracks().map(({ o, k }) => {
      const s = spec(o, k);
      const lane = div('ph-lane');
      lane.addEventListener('dblclick', (e) => {
        const r = lane.getBoundingClientRect();
        seek((e.clientX - r.left) / r.width);
        addTrack(o, k);
      });
      const name = div('ph-row-n', Object.assign(document.createElement('span'), { textContent: `${s.label}, ${isFx(o) ? nm(FX[o.id].n) : K.nameOf(o)}` }), K.iconBtn('trash', `${tl('tlDrop')}: ${s.label}`, () => dropTrack(o, k)));
      name.title = name.textContent;
      rows.append(div('ph-row-t', name, lane));
      return { o, k, lane };
    });
    if (!lanes.length) rows.append(K.hint(tl('tlHint')));
    el.replaceChildren(head, rows);
    const key = chosen && chosen.o.a?.[chosen.k]?.find((q) => q[0] === chosen.t);
    if (key && owners().includes(chosen.o))
      el.append(
        div(
          'ph-time-key',
          createSegmented({ label: tl('tlEase'), options: EASES.map((n, i) => ({ value: String(i), label: nm(n) })), value: String(key[2]), onChange: (v) => ((key[2] = +v), K.update(), K.record()) }).el,
          createButton({
            label: tl('tlKeyDrop'),
            onClick: () => {
              const { o, k } = chosen;
              if (o.a[k].length < 2) return dropTrack(o, k);
              o.a[k] = o.a[k].filter((q) => q !== key);
              chosen = null;
              sync();
              K.update();
              K.buildSidebar();
              K.record();
            },
          }).el
        )
      );
    paintKeys();
    paintHead();
    run();
    return el;
  }
  return { el, build, catchEdits, sync, addTrack, has, forget: () => ((known = new WeakMap()), (chosen = null)), keyed: (o, k) => !!o.a?.[k], stop: () => cancelAnimationFrame(raf) };
}
