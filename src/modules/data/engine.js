// Motor da aba Dados. O gráfico é montado uma vez num tamanho de papel fixo e
// só repintado: tela, PNG, vídeo, GIF e SVG saem do mesmo desenho.
import { layout, CHARTS } from './layouts.js';
import { draw, hitTest, inks } from './draw.js';
import { rolesOf } from './frame.js';
import { spaceOf } from './space.js';
import { createSvgContext } from '../../core/svgContext.js';
import { createFinish2D, finishOn } from '../../core/finish.js';
import { steadyRecorder } from '../../core/film.js';
import { sizeFor } from '../../core/exportSize.js';

const PAPER = 1100;
export const FONT = '"Space Grotesk", sans-serif';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** O gráfico sabe passar coluna por coluna (corrida)? */
export function canRace(o) {
  return !!CHARTS[o.chart]?.use.includes('race') && rolesOf(o.table, o.map).vals.length >= 3;
}

/** Onde cada movimento está em p (0 a 1 da volta). once: a tela só entra e fica. */
export function momentOf(o, p, { once = null } = {}) {
  const race = o.motion === 'race' && canRace(o);
  let grow = null;
  if (o.motion === 'grow') {
    // entra, fica, sai: o fim é igual ao começo
    if (once != null) grow = clamp(once, 0, 1);
    else grow = p < 0.3 ? p / 0.3 : p < 0.86 ? 1 : 1 - (p - 0.86) / 0.14;
    if (grow >= 1) grow = null;
  }
  // vai até a última coluna, espera um pouco e volta rápido pra primeira
  const at = race ? (p < 0.82 ? p / 0.82 : p < 0.92 ? 1 : 1 - smooth((p - 0.92) / 0.08)) : undefined;
  return { grow, at, p, beat: o.live ? (p * o.turns) % 1 : null, art: !!CHARTS[o.chart]?.art };
}

export function createDataEngine(canvas) {
  const ctx = canvas.getContext('2d');
  const pen = document.createElement('canvas').getContext('2d');
  const finish = createFinish2D();
  let o = null;
  let key = '';
  let page = null; // { marks, miss, u, W, H, ink }
  let raf = 0;
  let paused = false;
  let gone = false;
  let began = performance.now();
  let entered = performance.now();
  let last = 0;
  let job = null;
  let onMiss = null;

  const measure = (text, s, w = 500, role) => ((pen.font = `${w} ${s}px ${(role === 'title' && o.titleFont) || o.font || FONT}`), pen.measureText(text).width);

  function build(q, at, t = null) {
    const W = PAPER * Math.sqrt(q.ratio);
    const H = PAPER / Math.sqrt(q.ratio);
    const ink = inks(q.background, q.colors);
    const r = layout({
      table: q.table, chart: q.chart, opts: q.opts, map: q.map, W, H, n: ink.list.length, ramp: ink.ramp, lang: q.lang, measure, at, t, colors: ink.list, cell: q.cell,
      edits: q.edits, bare: q.bare, title: q.title, sub: q.sub, source: q.source, prefix: q.prefix, suffix: q.suffix,
    });
    return { ...r, W, H, ink };
  }

  function placeIn3D(q, P, p) {
    const z = q.space;
    if (!z?.on || CHARTS[q.chart]?.own3) return null;
    const go = z.move === 'full' || z.move === 'sway';
    const at = go && !still() ? p : 0;
    // parado, a conta de quem está na frente vale até algo mudar
    const key = JSON.stringify([z, at]);
    if (P.space && P.spaceKey === key) return P.space;
    P.spaceKey = key;
    return (P.space = spaceOf(P.marks, { ...z, sway: z.move === 'sway' ? z.swing : 0, full: z.move === 'full' }, P.box, P.u, at));
  }
  /** A arte com o acabamento por cima. A letra, se for pra ficar nítida, vem depois dele. */
  function dress(c, q, P, m, fx, p, moving, clear = false) {
    const g = c.getContext('2d');
    if (!finishOn(q)) return paint(g, c.width, c.height, q, P, m, { clear });
    paint(g, c.width, c.height, q, P, m, { clear, only: q.crisp ? 'art' : '' });
    fx.run(c, q, p, moving);
    if (q.crisp) paint(g, c.width, c.height, q, P, m, { clear, only: 'text' });
  }
  function paint(g, w, h, q, P, m, { clear = false, only = '', scale = w / P.W } = {}) {
    g.save();
    g.scale?.(w / P.W, h / P.H);
    draw(g, {
      marks: P.marks, W: P.W, H: P.H, ink: P.ink, u: P.u, fill: q.fill, cell: q.cell * P.u, shapes: q.shapes, ground: q.ground, round: q.round,
      grow: m.grow, beat: m.beat, font: q.font || FONT, titleFont: q.titleFont, space: placeIn3D(q, P, m.p || 0), clear, cells: q.cells, measure, scale, only,
    });
    g.restore();
  }

  const tOf = (m) => (m.art && m.beat != null && !still() ? m.beat : null);
  const loopAt = (now) => (((now - began) / 1000 / o.seconds) % 1 + 1) % 1;
  const enter = (now) => (now - entered) / 1000 / Math.min(2.4, o.seconds * 0.3);
  const entering = (now) => o.motion === 'grow' && enter(now) < 1;
  const moves = (now) => o && !paused && !page?.miss && ((o.live && !still()) || (o.space?.on && ['full', 'sway'].includes(o.space.move) && !still()) || entering(now) || (o.motion === 'race' && canRace(o)) || (finishOn(o) && (o.fPulse || o.fHear)));

  function frame(now) {
    raf = 0;
    if (gone || !o) return;
    const go = moves(now);
    // 30 por segundo sobram pra tinta que se mexe
    if (!go || now - last >= 1000 / 31) {
      last = now;
      render(now);
    }
    if (go) raf = requestAnimationFrame(frame);
  }
  const wake = () => (raf ||= requestAnimationFrame(frame));

  function now() {
    return paused || performance.now();
  }
  function moment() {
    const t = now();
    return momentOf(o, loopAt(t), { once: enter(t) });
  }
  function render() {
    if (!o) return;
    const m = moment();
    // peça de arte se mexe no próprio desenho, então é refeita a cada quadro
    if (m.at !== undefined || !page || page.t !== tOf(m)) page = { ...build(o, m.at, tOf(m)), t: tOf(m) };
    onMiss?.(page.miss || null);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (page.miss) {
      ctx.fillStyle = page.ink.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }
    dress(canvas, o, page, m, finish, loopAt(now()), moves(performance.now()));
  }

  function setOptions(next) {
    const before = o;
    o = next;
    const w = Math.max(2, Math.round(next.box.w * next.density));
    const h = Math.max(2, Math.round(next.box.h * next.density));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    // só refaz a conta do gráfico quando o que ele mostra mudou
    const sig = JSON.stringify([next.chart, next.opts, next.map, next.ratio, next.lang, next.title, next.sub, next.source, next.prefix, next.suffix, next.edits, next.titleFont, next.cell, next.background, next.colors, next.font]);
    if (sig !== key || before?.table !== next.table) (key = sig), (page = null);
    if (before && (before.motion !== next.motion || before.chart !== next.chart || before.table !== next.table)) replay();
    wake();
  }

  function replay() {
    began = entered = performance.now();
    if (paused) paused = began;
    wake();
  }

  /** O quadro parado do que está na tela, em qualquer tamanho. */
  async function still2(w, h, { clear = false } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const m = moment();
    m.grow = null; // no meio da entrada, a imagem sai inteira
    const P = m.at === undefined && page ? page : build(o, m.at);
    if (P.miss) throw new Error('sem gráfico');
    dress(c, o, P, m, finish, loopAt(now()), false, clear);
    return c;
  }
  async function exportPNG(long, opts) {
    const [w, h] = sizeFor(o.ratio, long);
    const c = await still2(w, h, opts);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob) throw new Error('imagem vazia');
    return blob;
  }
  async function exportSVG(clear) {
    const m = moment();
    m.grow = null;
    const P = m.at === undefined && page ? page : build(o, m.at);
    if (P.miss) throw new Error('sem gráfico');
    const [w, h] = sizeFor(o.ratio, 2000);
    const g = createSvgContext(w, h);
    paint(g, w, h, o, P, m, { clear });
    return g.toBlob();
  }

  /** Uma volta desenhada num canvas à parte: painter(p) pinta o ponto p. */
  function filmer(w, h, clear) {
    const q = { ...o };
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const fx = createFinish2D();
    let P = null;
    return {
      canvas: c,
      go(p) {
        const m = momentOf(q, p);
        const t = m.art ? m.beat : null;
        if (!P || m.at !== undefined || t != null) P = build(q, m.at, t);
        if (P.miss) throw new Error('sem gráfico');
        if (clear) g.clearRect(0, 0, w, h);
        dress(c, q, P, m, fx, p, true, clear);
        return c;
      },
      end: () => fx.dispose(),
    };
  }

  const mime = () => ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || 'video/webm';

  /** Vídeo de uma volta. Sai exato mesmo se o computador engasgar. */
  async function recordLoop(size, onTime) {
    if (job || gone) return null;
    job = { cancel: null };
    const seconds = o.seconds;
    const even = (v) => Math.max(2, Math.round(v / 2) * 2);
    const [w, h] = (size || [canvas.width, canvas.height]).map(even);
    const f = filmer(w, h);
    let rec = null;
    let tick = 0;
    try {
      f.go(0);
      const film = steadyRecorder(f.canvas);
      const stream = film?.stream || f.canvas.captureStream(0);
      const track = stream.getVideoTracks()[0];
      rec = film || new MediaRecorder(stream, { mimeType: mime(), videoBitsPerSecond: 16e6 });
      const chunks = [];
      return await new Promise((resolve, reject) => {
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onerror = (e) => reject(e.error || new Error('Falha ao gravar'));
        rec.onstop = () => (chunks.length ? resolve({ blob: new Blob(chunks, { type: rec.mimeType || 'video/webm' }), mimeType: rec.mimeType || 'video/webm' }) : reject(new Error('Vídeo vazio')));
        job.cancel = () => resolve(null);
        let begin = performance.now();
        let shown = -1;
        const step = () => {
          tick = 0;
          try {
            if (!rec.busy) {
              const t = film ? film.count() : (performance.now() - begin) / 1000;
              if (t >= seconds) return rec.stop();
              if (film || t - shown >= 1 / 30 - 0.004) {
                shown = t;
                f.go(t / seconds);
                track.requestFrame ? track.requestFrame() : stream.requestFrame();
                onTime?.(t / seconds);
              }
            }
            tick = requestAnimationFrame(step);
          } catch (err) {
            reject(err);
          }
        };
        rec.start();
        begin = performance.now();
        step();
      });
    } finally {
      cancelAnimationFrame(tick);
      if (rec && rec.state !== 'inactive') rec.stop();
      f.end();
      job = null;
    }
  }

  return {
    setOptions,
    replay,
    render: wake,
    exportPNG,
    exportSVG,
    recordLoop,
    filmer,
    isBusy: () => !!job,
    isPaused: () => !!paused,
    setPaused(v) {
      if (!!v === !!paused) return;
      if (v) paused = performance.now();
      else {
        const gap = performance.now() - paused;
        began += gap;
        entered += gap;
        paused = false;
      }
      wake();
    },
    onMiss: (fn) => (onMiss = fn),
    /** x e y de 0 a 1 na imagem. */
    hit(x, y) {
      if (!page || page.miss) return null;
      return hitTest(page.marks, x * page.W, y * page.H, page.u, page.space);
    },
    /** O texto embaixo do ponteiro, com os quatro cantos dele (0 a 1 na imagem). */
    textAt(x, y, id = null) {
      if (!page || page.miss) return null;
      const V = page.space;
      const [X, Y] = [x * page.W, y * page.H];
      for (let i = page.marks.length - 1; i >= 0; i--) {
        const m = page.marks[i];
        if (m.k !== 'text' || (id && m.id !== id)) continue;
        const w = measure(m.t, m.s, m.w, m.role) + (m.gap || 0) * m.s * m.t.length;
        const a = m.al === 'r' ? -w : m.al === 'c' ? -w / 2 : 0;
        const b = m.b === 't' ? 0 : m.b === 'm' ? -m.s * 0.45 : -m.s * 0.95;
        const flat = !V || m.head;
        const h = flat ? 0 : V.lift(m);
        let [px, py] = flat ? [X, Y] : V.back(X, Y + h);
        const [c, s] = [Math.cos(m.rot || 0), Math.sin(m.rot || 0)];
        [px, py] = [(px - m.x) * c + (py - m.y) * s, -(px - m.x) * s + (py - m.y) * c];
        const p = m.s * 0.15;
        if (!id && (px < a - p || px > a + w + p || py < b - p || py > b + m.s * 1.05 + p)) continue;
        const corners = [[a - p, b - p], [a + w + p, b - p], [a + w + p, b + m.s * 1.05 + p], [a - p, b + m.s * 1.05 + p]].map(([u, v]) => {
          const [gx, gy] = [m.x + u * c - v * s, m.y + u * s + v * c];
          const [sx, sy] = flat ? [gx, gy] : V.go(gx, gy);
          return [sx / page.W, (sy - h) / page.H];
        });
        return { id: m.id, role: m.role || 'label', t: m.t, head: !!m.head, corners };
      }
      return null;
    },
    /** Quanto a mão andou na tela, em medida de papel (no 3D o papel está deitado). */
    paperMove(dx, dy, head) {
      const V = page?.space;
      if (!V || head) return [dx, dy];
      const [a, b] = [V.back(0, 0), V.back(dx * page.W, dy * page.H)];
      return [(b[0] - a[0]) / page.W, (b[1] - a[1]) / page.H];
    },
    /** Miniatura de outro gráfico com os mesmos dados. */
    thumb(c, more) {
      if (!o) return false;
      const q = { ...o, title: '', sub: '', source: '', edits: null, bare: true, ...more };
      q.ratio = c.width / c.height;
      q.opts = { ...q.opts, axis: false, values: false, legend: false };
      const P = build(q);
      if (P.miss) return P.miss;
      paint(c.getContext('2d'), c.width, c.height, q, P, { grow: null, beat: null, p: 0 });
      return '';
    },
    colorOf: (c) => page?.ink.list[((c % page.ink.list.length) + page.ink.list.length) % page.ink.list.length],
    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      job?.cancel?.();
      finish.dispose();
    },
  };
}
