// Ferramentas de mão do Studio: deformar, congelar, malha, caminho, rastro,
// pincel de efeito, carimbo, remendo e caneta. Cada uma cuida do próprio
// arrasto, das próprias opções e das marcas por cima da imagem.
import { HANDS, meshAt, meshMoved, meshResize, newMesh, newTrail, evenPoints, smoothPath, PATH_POINTS } from './warp.js';
import { healArea } from './heal.js';
import { toFrame, maskEdges, MASK } from './place.js';
import { EFFECTS, FX, GROUPS, PAINTED, MAX_STACK, makeFx } from './effects.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton } from '../../ui/controls/button.js';
import { savePhoto } from '../../core/photos.js';
import { showToast } from '../../ui/toast.js';

export const HAND_TOOLS = ['push', 'stay', 'mesh', 'path', 'trail', 'fxbrush', 'clone', 'heal', 'pen'];
const RINGED = ['push', 'stay', 'fxbrush', 'clone', 'heal', 'trail'];
const hex20 = () => Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

/** K: o que a aba empresta (estado, motor, textos e as funções de camada). */
export function createHands(K) {
  const { S, eng, tl, nm, previewWrap } = K;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ph-marks');
  previewWrap.append(svg);
  let act = null; // o arrasto em andamento
  let tick = 0;
  let from = null; // de onde o carimbo copia: { l, u, v }
  let gap = null; // distância fixa entre a origem e o pincel
  let aiming = false;
  let busy = false;
  let pen = [];
  const size = () => [previewWrap.offsetWidth, previewWrap.offsetHeight];
  const redo = () => (K.buildSidebar(), K.record());

  // ---- foto que a mão muda: ela vira uma foto nova, a de antes continua guardada ----
  function photo() {
    if (busy) return null;
    const ok = (l) => l && !K.isPiece(l) && l.src !== 'video' && l.src !== 'camera';
    const l = ok(K.layer()) ? K.layer() : S.layers.findLast((o) => ok(o) && o.on);
    if (!l) return showToast(tl('needPhoto')), null;
    if (l.lock) return showToast(tl('lockedNow')), null;
    return l;
  }
  function openEdit(l) {
    const c = eng.readFull(l.src);
    const box = K.layerBox(l);
    if (!c || !box) return null;
    const copy = document.createElement('canvas');
    copy.width = c.width;
    copy.height = c.height;
    copy.getContext('2d').drawImage(c, 0, 0);
    const r = S.brush / 200;
    return { l, src: l.src, c, x: c.getContext('2d'), from: copy, rx: Math.max(1, (r / box.W) * c.width), ry: Math.max(1, (r / box.H) * c.height) };
  }
  async function saveEdit(E) {
    busy = true;
    try {
      const blob = await new Promise((r) => E.c.toBlob(r, 'image/webp', 0.95));
      if (!blob) throw new Error('sem imagem');
      const id = await savePhoto(blob).catch(hex20);
      if (!K.here()) return;
      K.blobs.set(id, blob);
      eng.setMedia('photo:' + id, E.c);
      const used = S.layers.filter((l) => l.src === E.src);
      used.forEach((l) => (l.src = 'photo:' + id));
      eng.retouch(E.src, E.from);
      K.update();
      if (used.length) redo();
    } catch (err) {
      console.error(err);
      eng.retouch(E.src, E.from);
      showToast(tl('badPhoto'), { kind: 'error' });
    } finally {
      busy = false;
      paint();
    }
  }
  // ---- carimbo ----
  function stampTo(E, a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot((b[0] - a[0]) / E.rx, (b[1] - a[1]) / E.ry) * 4));
    for (let i = a === b ? 0 : 1; i <= n; i++) {
      const [x, y] = [0, 1].map((c) => a[c] + ((b[c] - a[c]) * i) / n);
      const { tip, soft } = E;
      const t = tip.getContext('2d');
      t.globalCompositeOperation = 'source-over';
      t.clearRect(0, 0, tip.width, tip.height);
      t.drawImage(E.from, E.rx + gap[0] - x, E.ry + gap[1] - y);
      t.globalCompositeOperation = 'destination-in';
      t.drawImage(soft, 0, 0);
      E.x.drawImage(tip, x - E.rx, y - E.ry);
    }
    if (!E.wait) E.wait = requestAnimationFrame(() => ((E.wait = 0), K.here() && act?.E === E && eng.retouch(E.src, E.c)));
  }
  function tipFor(E) {
    const make = () => Object.assign(document.createElement('canvas'), { width: Math.ceil(E.rx * 2), height: Math.ceil(E.ry * 2) });
    E.tip = make();
    E.soft = make();
    const x = E.soft.getContext('2d');
    x.scale(E.rx, E.ry);
    const g = x.createRadialGradient(1, 1, Math.max(0, 0.98 - S.soft / 100), 1, 1, 1);
    g.addColorStop(0, '#000');
    g.addColorStop(1, '#0000');
    x.fillStyle = g;
    x.fillRect(0, 0, 2, 2);
  }
  const inPhoto = (E, p) => {
    const [u, v] = K.inFrame(E.l, p);
    return [u * E.c.width, (1 - v) * E.c.height];
  };
  // ---- remendo: só o pedaço em volta da mancha entra na conta ----
  function healStroke(E, pts) {
    const at = pts.map((p) => inPhoto(E, p));
    const xs = at.map((p) => p[0]);
    const ys = at.map((p) => p[1]);
    const lo = [Math.min(...xs) - E.rx, Math.min(...ys) - E.ry];
    const hi = [Math.max(...xs) + E.rx, Math.max(...ys) + E.ry];
    const more = Math.max(hi[0] - lo[0], hi[1] - lo[1]) * 2 + 40;
    const x0 = Math.max(0, Math.floor(lo[0] - more));
    const y0 = Math.max(0, Math.floor(lo[1] - more));
    const w = Math.min(E.c.width, Math.ceil(hi[0] + more)) - x0;
    const h = Math.min(E.c.height, Math.ceil(hi[1] + more)) - y0;
    if (w < 8 || h < 8) return false;
    const k = Math.min(1, 1100 / Math.max(w, h));
    const make = () => Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
    const part = make();
    const px = part.getContext('2d', { willReadFrequently: true });
    px.imageSmoothingQuality = 'high';
    px.drawImage(E.from, x0, y0, w, h, 0, 0, part.width, part.height);
    const draw = (grow) => {
      const m = make();
      const x = m.getContext('2d', { willReadFrequently: true });
      at.forEach((p, i) => {
        const q = at[i - 1] || p;
        const n = Math.max(1, Math.ceil(Math.hypot((p[0] - q[0]) / E.rx, (p[1] - q[1]) / E.ry) * 5));
        for (let j = 0; j <= n; j++) {
          x.beginPath();
          x.ellipse((q[0] + ((p[0] - q[0]) * j) / n - x0) * k, (q[1] + ((p[1] - q[1]) * j) / n - y0) * k, E.rx * k + grow, E.ry * k + grow, 0, 0, 7);
          x.fill();
        }
      });
      return m;
    };
    const a = draw(2).getContext('2d').getImageData(0, 0, part.width, part.height).data;
    const mask = new Uint8Array(part.width * part.height);
    for (let i = 0; i < mask.length; i++) mask[i] = a[i * 4 + 3] > 60 ? 1 : 0;
    const img = px.getImageData(0, 0, part.width, part.height);
    if (!healArea(img.data, part.width, part.height, mask)) return false;
    px.putImageData(img, 0, 0);
    px.globalCompositeOperation = 'destination-in';
    px.drawImage(draw(0.5), 0, 0);
    E.x.imageSmoothingQuality = 'high';
    E.x.drawImage(part, x0, y0, w, h);
    return true;
  }

  // ---- caneta ----
  function penLine(closed) {
    const out = [];
    const n = closed ? pen.length : pen.length - 1;
    for (let i = 0; i < n; i++) {
      const [a, b] = [pen[i], pen[(i + 1) % pen.length]];
      const c = [a.x + a.hx, a.y + a.hy];
      const d = [b.x - b.hx, b.y - b.hy];
      const steps = a.hx || a.hy || b.hx || b.hy ? 24 : 1;
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const q = 1 - t;
        out.push([q ** 3 * a.x + 3 * q * q * t * c[0] + 3 * q * t * t * d[0] + t ** 3 * b.x, q ** 3 * a.y + 3 * q * q * t * c[1] + 3 * q * t * t * d[1] + t ** 3 * b.y]);
      }
    }
    const end = closed ? pen[0] : pen.at(-1);
    out.push([end.x, end.y]);
    return out;
  }
  function endPen(closed = S.penTo === 'area') {
    if (pen.length < (S.penTo === 'area' ? 3 : 2)) return showToast(tl('penFew'));
    const line = penLine(closed);
    pen = [];
    act = null;
    if (S.penTo === 'area') eng.markShape('lasso', line, S.how);
    else if (S.penTo === 'line') K.addStroke(line);
    else setPath(line);
    K.paintArea();
    paint();
    redo();
  }
  // ---- caminho ----
  function setPath(line) {
    const pts = evenPoints(line, K.ratio(), PATH_POINTS);
    if (pts.length < 2) return;
    let fx = K.openFx();
    if (fx?.id !== 'follow') {
      if (S.stack.length >= MAX_STACK) return showToast(tl('fxFull'));
      fx = K.insertFx(makeFx('follow'));
    }
    fx.pt = pts.flatMap((p) => p.map((v) => Math.round(v * 1000)));
    K.touched();
  }

  function brushFx() {
    const now = K.openFx();
    if (now?.id === S.fxb && now.mk) return now;
    if (S.rub) return null;
    if (S.stack.length >= MAX_STACK) return showToast(tl('fxFull')), null;
    return K.insertFx({ ...makeFx(S.fxb), w: PAINTED, k: [18, 50, 0, 0, '#ea4431'], mk: 'live', fresh: true });
  }

  function down(p, e) {
    const y = 1 - p[1];
    const r = S.brush / 200;
    const tool = S.drag;
    if (tool === 'push') {
      act = { p };
      if (S.hand !== 'push') {
        const go = () => (eng.handAt(S.hand, act.p[0], 1 - act.p[1], 0, 0, r * 2, S.handF / 500), (act.moved = true));
        go();
        clearInterval(tick);
        tick = setInterval(() => (act && K.here() ? go() : clearInterval(tick)), 33);
      }
    } else if (tool === 'stay') (eng.stayAt(p[0], y, p[0], y, r, !S.rub), (act = { p }), paint());
    else if (tool === 'fxbrush') {
      const fx = brushFx();
      if (!fx) return;
      eng.brushStart(fx.fresh ? '' : fx.mk);
      delete fx.fresh;
      act = { p, fx };
      fx.mk = 'live';
      eng.brushAt(p[0], y, p[0], y, r, !S.rub);
      K.touched();
    } else if (tool === 'mesh') {
      const [w, h] = size();
      const { n, d } = S.mesh;
      let best = K.touch(e) ? 40 : 28;
      for (let i = 0; i < n * n; i++) {
        const q = [(i % n) / (n - 1) + d[i * 2] / 1000, Math.floor(i / n) / (n - 1) + d[i * 2 + 1] / 1000];
        const far = Math.hypot((q[0] - p[0]) * w, (q[1] - p[1]) * h);
        if (far < best / K.zoom()) ((best = far * K.zoom()), (act = { i, off: [q[0] - p[0], q[1] - p[1]] }));
      }
      paint();
    } else if (tool === 'path') ((act = { pts: [p] }), paint());
    else if (tool === 'trail') act = { p, rec: [], t: performance.now() };
    else if (tool === 'clone') {
      const l = photo();
      if (!l) return;
      const [u, v] = K.inFrame(l, p);
      if (e.altKey || aiming || !from || !S.layers.includes(from.l)) {
        from = { l, u, v };
        gap = null;
        aiming = false;
        paint();
        K.buildSidebar();
        return;
      }
      const E = openEdit(l);
      if (!E) return;
      tipFor(E);
      const at = inPhoto(E, p);
      gap ||= [at[0] - from.u * E.c.width, at[1] - (1 - from.v) * E.c.height];
      act = { E, at };
      stampTo(E, at, at);
    } else if (tool === 'heal') {
      const l = photo();
      const E = l && openEdit(l);
      if (E) ((act = { E, pts: [p] }), paint());
    } else if (tool === 'pen') {
      const [w, h] = size();
      const near = (K.touch(e) ? 22 : 11) / K.zoom();
      const i = pen.findIndex((q) => Math.hypot((q.x - p[0]) * w, (q.y - p[1]) * h) < near);
      if (i === 0 && pen.length > 2 && !e.altKey) return endPen(true);
      if (i >= 0) act = { q: pen[i], move: true };
      else {
        const q = { x: p[0], y: p[1], hx: 0, hy: 0 };
        pen.push(q);
        act = { q };
      }
      paint();
      if (pen.length < 4) K.buildSidebar();
    }
  }
  function move(was, now, e) {
    if (!act) return;
    const [dx, dy] = [now[0] - was[0], now[1] - was[1]];
    const r = S.brush / 200;
    const tool = S.drag;
    if (tool === 'push') {
      act.p = now;
      if (S.hand === 'push' && (dx || dy)) (eng.handAt('push', now[0], 1 - now[1], dx, -dy, r * 2), (act.moved = true));
    } else if (tool === 'stay') (eng.stayAt(was[0], 1 - was[1], now[0], 1 - now[1], r, !S.rub), paint());
    else if (tool === 'fxbrush') eng.brushAt(was[0], 1 - was[1], now[0], 1 - now[1], r, !S.rub);
    else if (tool === 'mesh') {
      const { n, d } = S.mesh;
      d[act.i * 2] = Math.round((now[0] + act.off[0] - (act.i % n) / (n - 1)) * 1000);
      d[act.i * 2 + 1] = Math.round((now[1] + act.off[1] - Math.floor(act.i / n) / (n - 1)) * 1000);
      act.moved = true;
      eng.invalidate();
      paint();
    } else if (tool === 'path') (act.pts.push(now), paint());
    else if (tool === 'trail') {
      eng.trailAt(now[0], 1 - now[1], dx, -dy);
      const t = (performance.now() - act.t) / (eng.secs() * 1000);
      if (t <= 1 && act.rec.length < 1800) act.rec.push(Math.round(t * 1000), Math.round(now[0] * 1000), Math.round(now[1] * 1000));
    } else if (tool === 'clone') {
      const at = inPhoto(act.E, now);
      stampTo(act.E, act.at, at);
      act.at = at;
      paint();
    } else if (tool === 'heal') (act.pts.push(now), paint());
    else if (tool === 'pen') {
      const { q } = act;
      if (act.move && !e.altKey) ((q.x += dx), (q.y += dy));
      else ((q.hx = now[0] - q.x), (q.hy = now[1] - q.y));
      paint();
    }
  }
  function up() {
    const a = act;
    act = null;
    clearInterval(tick);
    if (!a) return;
    const tool = S.drag;
    if (tool === 'push' ? a.moved : tool === 'stay') redo();
    else if (tool === 'mesh') a.moved && (K.update(), redo());
    else if (tool === 'fxbrush') {
      a.fx.mk = eng.brushEnd();
      if (!a.fx.mk) K.dropFx(a.fx);
      K.touched();
      redo();
    } else if (tool === 'path') (a.pts.length > 2 && (setPath(a.pts), redo()), paint());
    else if (tool === 'trail') {
      if (a.rec.length > 12) {
        S.trail.rec = a.rec;
        S.motion = true;
        K.resume();
        eng.seek(0);
        K.update();
        redo();
      }
    } else if (tool === 'clone' && a.E) (cancelAnimationFrame(a.E.wait), eng.retouch(a.E.src, a.E.c), saveEdit(a.E));
    else if (tool === 'heal') {
      busy = true;
      paint(a.pts);
      // dá um quadro pra marca aparecer antes da conta
      setTimeout(() => {
        busy = false;
        if (!K.here()) return;
        const ok = healStroke(a.E, a.pts);
        if (ok) return void saveEdit(a.E);
        paint();
        showToast(tl('healFail'), { duration: 5000 });
      }, 30);
    }
    paint(tool === 'heal' ? a.pts : null);
  }
  // o segundo dedo entrou, ou a ferramenta mudou
  function cancel(all = false) {
    clearInterval(tick);
    if (act?.fx) ((act.fx.mk = eng.brushEnd()), act.fx.mk || K.dropFx(act.fx));
    if (act?.E?.tip) eng.retouch(act.E.src, act.E.from);
    act = null;
    if (all) ((pen = []), (aiming = false));
    paint();
  }
  let last = null;
  function hover(p, e) {
    if (S.drag === 'trail' && !act && e.pointerType !== 'touch') {
      if (last) eng.trailAt(p[0], 1 - p[1], p[0] - last[0], last[1] - p[1]);
      last = p;
    } else last = null;
  }
  function key(e) {
    if (S.drag !== 'pen' || !pen.length) return false;
    if (e.key === 'Enter') endPen();
    else if (e.key === 'Escape') ((pen = []), paint(), K.buildSidebar());
    else if (e.key === 'Backspace' || e.key === 'Delete') (pen.pop(), paint(), K.buildSidebar());
    else return false;
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  // ---- marcas por cima da imagem ----
  function paint(healing = null) {
    const [w, h] = size();
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const z = 1 / K.zoom();
    const P = ([x, y]) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`;
    const line = (pts, shut = false) => 'M' + pts.map(P).join('L') + (shut ? 'Z' : '');
    const both = (d) => `<path class="is-under" stroke-width="${4 * z}" d="${d}"/><path stroke-width="${1.6 * z}" d="${d}"/>`;
    const dot = (p, r, cls = '') => `<circle class="${cls}" cx="${(p[0] * w).toFixed(1)}" cy="${(p[1] * h).toFixed(1)}" r="${r * z}" stroke-width="${2 * z}"/>`;
    let out = '';
    const tool = S.drag;
    if (tool === 'stay' && eng.hasStay()) out = `<g transform="scale(${w / MASK} ${h / MASK})"><path class="is-ice" vector-effect="non-scaling-stroke" stroke-width="3" d="${maskEdges(eng.stayMap())}"/></g>`;
    if (tool === 'mesh') {
      const { n } = S.mesh;
      const at = (u, v) => {
        const [x, y] = meshAt(S.mesh, u, v);
        return [u + x, v + y];
      };
      let d = '';
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const steps = (n - 1) * 6;
        d += line(Array.from({ length: steps + 1 }, (_, k) => at(t, k / steps))) + line(Array.from({ length: steps + 1 }, (_, k) => at(k / steps, t)));
      }
      out = both(d);
      for (let i = 0; i < n * n; i++) out += dot(at((i % n) / (n - 1), Math.floor(i / n) / (n - 1)), act?.i === i ? 9 : 6, act?.i === i ? 'is-on' : '');
    }
    if (tool === 'path') {
      const fx = K.openFx();
      const pts = act?.pts || (fx?.id === 'follow' && fx.pt ? smoothPath(fx.pt, 4).map(([x, y]) => [x / 1000, y / 1000]) : null);
      if (pts?.length > 1) out = both(line(pts)) + dot(pts[0], 6) + dot(pts.at(-1), 6, 'is-on');
    }
    if (tool === 'trail' && S.trail.rec.length > 3 && !act) {
      const pts = [];
      for (let i = 0; i < S.trail.rec.length; i += 3) pts.push([S.trail.rec[i + 1] / 1000, S.trail.rec[i + 2] / 1000]);
      out = both(line(pts));
    }
    if (tool === 'clone' && from && S.layers.includes(from.l)) {
      const m = eng.media(from.l.src);
      if (m) {
        let { u, v } = from;
        if (act?.at) ((u = (act.at[0] - gap[0]) / act.E.c.width), (v = 1 - (act.at[1] - gap[1]) / act.E.c.height));
        const p = toFrame(from.l, [u, v], K.ratio(), m.aspect);
        const [x, y] = [p[0] * w, p[1] * h];
        out = both(`M${x - 12 * z} ${y}H${x + 12 * z}M${x} ${y - 12 * z}V${y + 12 * z}`) + dot(p, 8);
      }
    }
    if (tool === 'heal') {
      const pts = act?.pts || healing;
      if (pts) out = `<path class="is-heal" stroke-width="${(S.brush / 100) * h}" d="${line(pts.length > 1 ? pts : [pts[0], [pts[0][0] + 0.0005, pts[0][1]]])}"/>`;
    }
    if (tool === 'pen' && pen.length) {
      out = pen.length > 1 ? both(line(penLine(false))) : '';
      for (const q of pen) if (q.hx || q.hy) out += both(line([[q.x - q.hx, q.y - q.hy], [q.x + q.hx, q.y + q.hy]])) + dot([q.x + q.hx, q.y + q.hy], 4) + dot([q.x - q.hx, q.y - q.hy], 4);
      pen.forEach((q, i) => (out += dot([q.x, q.y], i ? 6 : 8, i ? '' : 'is-on')));
    }
    if (tool === 'center') {
      const own = S.stack.filter((f) => f.on && f.c);
      const seen = [...(own.length ? [[S.center, '', !K.openFx()?.c]] : []), ...own.map((f) => [f.c, nm(FX[f.id].n), f === K.openFx()])];
      for (const [c, name, on] of seen) {
        const p = [0.5 + c[0] / 200, 0.5 + c[1] / 200];
        out += dot(p, on ? 9 : 6, on ? 'is-on' : '') + (name ? `<text x="${p[0] * w + 14 * z}" y="${p[1] * h + 5 * z}" font-size="${13 * z}">${name}</text>` : '');
      }
    }
    svg.innerHTML = out;
  }

  // ---- opções da ferramenta na mão ----
  const btn = (k, onClick, variant) => createButton({ label: tl(k), variant, onClick }).el;
  const bar = (o, key, label, min, max, unit, def, done = () => {}) => createSlider({ label: tl(label), min, max, step: 1, value: o[key], def, formatValue: (v) => `${v}${unit}`, onChange: (v) => ((o[key] = v), done()) }).el;
  const brush = () => bar(S, 'brush', 'brush', 1, 60, '%', 22);
  const rub = (label) => createToggleSwitch({ label: tl(label), value: S.rub, onChange: (v) => (S.rub = v) }).el;
  function els() {
    const tool = S.drag;
    const f = K.openFx();
    if (tool === 'push')
      return [
        createSegmented({ label: tl('handHow'), options: HANDS.map((v) => ({ value: v, label: tl('hand_' + v) })), value: S.hand, onChange: (v) => ((S.hand = v), K.buildSidebar()) }).el,
        brush(),
        ...(S.hand === 'push' ? [] : [bar(S, 'handF', 'handF', 1, 100, '%', 30)]),
        K.hint(tl(S.hand === 'push' ? 'pushHint' : S.hand === 'calm' ? 'calmHint' : 'holdHint')),
        ...(eng.hasPush() ? [btn('clearPush', () => (eng.setPush(''), redo()))] : []),
      ];
    if (tool === 'stay') return [brush(), rub('unstay'), K.hint(tl('stayHint')), ...(eng.hasStay() ? [btn('clearStay', () => (eng.setStay(''), paint(), redo()))] : [])];
    if (tool === 'mesh')
      return [
        createStepper({ label: tl('meshN'), min: 3, max: 9, step: 1, value: S.mesh.n, onChange: (v) => ((S.mesh = meshResize(S.mesh, v)), K.update(), paint(), K.record()) }).el,
        K.hint(tl('meshHint')),
        ...(meshMoved(S.mesh) ? [btn('meshReset', () => ((S.mesh = newMesh(S.mesh.n)), K.update(), paint(), redo()))] : []),
      ];
    if (tool === 'path') return [K.hint(tl('pathHint')), ...(f?.id === 'follow' && f.pt ? [btn('pathNew', () => (K.setOpenFx(null), paint(), K.buildSidebar()))] : [])];
    if (tool === 'trail') {
      const T = S.trail;
      return [
        createSegmented({ label: tl('handHow'), options: HANDS.slice(0, 5).map((v) => ({ value: v, label: tl('hand_' + v) })), value: T.kind, onChange: (v) => ((T.kind = v), K.update()) }).el,
        bar(T, 'amt', 'trailAmt', -400, 400, '%', 100, K.update),
        bar(T, 'size', 'brush', 4, 80, '%', 26, K.update),
        bar(T, 'fade', 'trailFade', 5, 100, '%', 45, K.update),
        K.hint(tl('trailHint')),
        ...(T.rec.length ? [btn('trailDrop', () => ((S.trail = { ...S.trail, rec: [] }), K.update(), paint(), redo()))] : []),
      ];
    }
    if (tool === 'fxbrush')
      return [
        K.select({ label: tl('fxbWhich'), options: GROUPS.flatMap(([g, ...name]) => EFFECTS.filter((x) => x.g === g).map((x) => ({ value: x.id, label: nm(x.n), group: nm(name) }))), value: S.fxb, onChange: (v) => ((S.fxb = v), K.buildSidebar()) }),
        brush(),
        rub('fxbRub'),
        K.hint(tl('fxbHint')),
        ...(f?.mk && f.id === S.fxb ? [btn('fxbNew', () => (K.setOpenFx(null), K.buildSidebar()))] : []),
      ];
    if (tool === 'clone')
      return [
        btn('cloneFrom', () => ((aiming = true), showToast(tl('cloneAim')), K.buildSidebar()), from ? undefined : 'primary'),
        brush(),
        bar(S, 'soft', 'penS', 0, 98, '%', 40),
        K.hint(tl(aiming || !from ? 'cloneAim' : 'cloneHint')),
      ];
    if (tool === 'heal') return [brush(), K.hint(tl('healHint'))];
    if (tool === 'pen')
      return [
        createSegmented({ label: tl('penTo'), options: ['area', 'line', 'path'].map((v) => ({ value: v, label: tl('penTo_' + v) })), value: S.penTo, onChange: (v) => ((S.penTo = v), K.buildSidebar()) }).el,
        ...(S.penTo === 'line' ? K.inkEls() : []),
        K.hint(tl('penHint')),
        ...(pen.length ? [btn('penEnd', () => endPen(), 'primary'), btn('penBack', () => (pen.pop(), paint(), K.buildSidebar()))] : []),
        ...(S.penTo === 'area' ? K.areaEls() : []),
      ];
    return [];
  }
  return {
    down, move, up, cancel, hover, key, paint, els,
    ring: () => (!RINGED.includes(S.drag) ? 0 : S.drag === 'trail' ? S.trail.size * 2 : S.drag === 'push' ? S.brush * 2 : S.brush),
    busy: () => busy || !!act,
  };
}
export const handState = () => ({ hand: 'push', handF: 30, rub: false, soft: 40, fxb: 'mosh', penTo: 'area', mesh: newMesh(), trail: newTrail() });
