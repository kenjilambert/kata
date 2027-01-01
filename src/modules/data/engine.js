// Motor da aba Dados. O gráfico é montado uma vez num tamanho de papel fixo e
// só repintado: tela, PNG, vídeo, GIF e SVG saem do mesmo desenho.
import { layout, CHARTS, DEFAULTS } from './layouts.js';
import { print } from './matters.js';
import { draw, hitTest, inks } from './draw.js';
import { tuneInk, deepInk } from './fine.js';
import { rolesOf } from './frame.js';
import { spaceOf, outlineOf } from './space.js';
import { SPACE } from './state.js';
import { loadGeo, geoReady } from './geo.js';
import { createSvgContext } from '../../core/svgContext.js';
import { svgTextLive } from '../../core/letterCurves.js';
import { opticMisses, opticWaits } from './optics.js';
import { createFinish2D, finishOn, FINISH_PLACE, FINISH_ZERO } from '../../core/finish.js';
import { steadyRecorder } from '../../core/film.js';
import { sizeFor } from '../../core/exportSize.js';
import { dayOf } from '../../core/color.js';
import { formsKey } from '../../core/shapeForm.js';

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
  let small = null; // acabamento das miniaturas
  let pulse = null; // a última resposta de alive()
  let onMiss = null;
  let onGeo = null;
  let fetching = false;
  /** O contorno dos países só é baixado quando um mapa aparece. */
  function needGeo() {
    if (fetching) return;
    fetching = true;
    loadGeo('all').then(() => {
      fetching = false;
      if (gone) return;
      page = null;
      onGeo?.();
      wake();
    }).catch((err) => {
      console.warn('Dataviz: mapa', err);
      fetching = false;
      onMiss?.('offline');
    });
  }

  const measure = (text, s, w = 500, role, f) => ((pen.font = `${w} ${s}px ${f || o.fonts?.[role] || (role === 'title' && o.titleFont) || o.font || FONT}`), pen.measureText(text).width);

  function build(q, at, t = null) {
    const W = PAPER * Math.sqrt(q.ratio);
    const H = PAPER / Math.sqrt(q.ratio);
    const base = tuneInk(inks(q.background, q.colors), q.opts);
    const ink = CHARTS[q.chart]?.lit || q.chart === 'gel' ? deepInk(base) : base;
    const r = layout({
      table: q.table, chart: q.chart, opts: q.opts, map: q.map, W, H, n: ink.list.length, ramp: ink.ramp, lang: q.lang, measure, at, t, colors: ink.list, ground: typeof q.background === 'string' ? q.background : '#0a0a0a', palette: (q.colors || []).map((c) => c.color ?? c).filter((c) => typeof c === 'string'), cell: q.cell,
      ja: q.ja, own: q.own, about: q.about, edits: q.edits, board: q.board, symbols: q.symbols, fonts: q.fonts, bare: q.bare, heads: q.heads, tags: q.tags, title: q.title, sub: q.sub, source: q.source, prefix: q.prefix, suffix: q.suffix,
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
    q = { ...q, dayRgb: dayOf(P.ink.bg) };
    fx.run(c, q, p, moving);
    if (P.band && q.opts?.guard !== false && !clear) shield(c, q, P, fx, p, moving);
    if (q.crisp) paint(g, c.width, c.height, q, P, m, { clear, only: 'text' });
  }
  const STRONG = [...FINISH_PLACE, 'fRibGlass', 'fMelt', 'fKnit'];
  /** Na capa a distorção não engole o título: a faixa dele fica lisa, com passagem suave. */
  function shield(c, q, P, fx, p, moving) {
    if (!STRONG.some((k) => q[k])) return;
    const [w, h] = [c.width, c.height];
    const calm = (fx.sheet ||= document.createElement('canvas'));
    if (calm.width !== w || calm.height !== h) (calm.width = w), (calm.height = h);
    const g = calm.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = P.ink.bg;
    g.fillRect(0, 0, w, h);
    const still = { ...q, ...Object.fromEntries(STRONG.map((k) => [k, FINISH_ZERO[k]])) };
    (fx.calm ||= createFinish2D()).run(calm, still, p, moving);
    const side = P.band[2] === 'x';
    const k = h / P.H;
    const soft = 90 * P.u * k;
    const [a, b] = [P.band[0] * k, P.band[1] * k];
    const top = a <= 0;
    const [m0, m1] = [top ? b : a - soft, top ? b + soft : a];
    const mask = side ? g.createLinearGradient(m0, 0, m1, 0) : g.createLinearGradient(0, m0, 0, m1);
    mask.addColorStop(top ? 1 : 0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.5, 'rgba(0,0,0,.6)');
    mask.addColorStop(top ? 0 : 1, '#000');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = mask;
    g.fillRect(0, 0, w, h);
    c.getContext('2d').drawImage(calm, 0, 0);
  }
  function paint(g, w, h, q, P, m, { clear = false, only = '', scale = w / P.W } = {}) {
    g.save();
    g.scale?.(w / P.W, h / P.H);
    draw(g, {
      marks: P.marks, W: P.W, H: P.H, ink: P.ink, u: P.u, signs: q.opts?.icons === 'swap', fill: q.fill === 'auto' ? CHARTS[q.chart]?.fill || (CHARTS[q.chart]?.art ? 'flat' : 'riot') : q.fill, cell: q.cell * P.u, shapes: q.shapes, ground: q.ground, round: q.round,
      grow: m.grow, beat: m.beat, font: q.font || FONT, titleFont: q.titleFont, own: q.own, space: placeIn3D(q, P, m.p || 0), clear, cells: q.cells, measure, scale, only, chart: q.chart, rush: g === ctx && rush, quick: g === ctx && moves(performance.now()), later: g === ctx || !!q.later,
      look: { ...DEFAULTS, ...CHARTS[q.chart]?.set, ...q.opts }, photo: q.photo || null, photoUrl: q.photoUrl || '',
    });
    g.restore();
  }

  const tOf = (m) => (m.art && m.beat != null && !still() ? m.beat : null);
  const loopAt = (now) => (((now - began) / 1000 / o.seconds) % 1 + 1) % 1;
  const enter = (now) => (now - entered) / 1000 / Math.min(2.4, o.seconds * 0.3);
  const entering = (now) => o.motion === 'grow' && enter(now) < 1;
  const moves = (now) => o && !paused && !page?.miss && ((o.live && !still()) || (o.space?.on && ['full', 'sway'].includes(o.space.move) && !still()) || entering(now) || (o.motion === 'race' && canRace(o)) || (finishOn(o) && (o.fPulse || o.fHear)));

  // arrastando um controle: gráfico de luz sai em resolução menor e volta inteiro ao soltar
  let rush = false;
  let seen = -1e9;
  let calm = 0;

  function frame(now) {
    raf = 0;
    if (gone || !o || off) return;
    const go = moves(now);
    rush = !go && !calm && now - seen < 320;
    // 30 por segundo sobram pra tinta que se mexe
    // quadro caro ganha intervalo maior: o resto da tela continua respondendo
    if (!go || now - last >= Math.max(1000 / 31, cost * 1.6)) {
      last = now;
      const t = performance.now();
      try {
        clearTimeout(settle);
        render(now);
        if (rush && page?.marks?.some((m) => m.k === 'field')) settle = setTimeout(() => ((calm = 1), !gone && wake()), 200);
        calm = 0;
        seen = performance.now();
        if (stuck < 9) stuck = 0;
      } catch (err) {
        // um quadro que falha não para os próximos
        if (!stuck++) console.error('Dataviz: quadro', err);
        if (stuck > 8) return void quit();
      }
      cost = performance.now() - t;
    }
    if (go || stuck) raf ||= requestAnimationFrame(frame);
  }
  let cost = 0;
  let settle = 0;
  let stuck = 0;
  // de volta ao Kata, a imagem pode ter sido apagada pelo sistema
  const back = () => !document.hidden && (anew(), wake());
  document.addEventListener('visibilitychange', back);
  let tired = 0;
  let again = 0;
  /** A peça não saiu: tenta mais umas vezes, com calma, e aí avisa. */
  function retry() {
    if (again) return;
    if (tired++ > 2) return void quit();
    again = setTimeout(() => ((again = 0), !gone && wake()), 900 * tired);
  }
  // desistiu: para de desenhar até mudar alguma coisa ou a pessoa tentar de novo
  let off = false;
  const quit = () => ((off = true), onMiss?.('card'));
  const anew = () => ((stuck = tired = 0), (off = false));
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
    if (page.miss === 'geo') needGeo();
    else onMiss?.(page.miss || null);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (page.miss) {
      ctx.fillStyle = page.ink.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const before = opticMisses();
    const waited = opticWaits();
    dress(canvas, o, page, m, finish, loopAt(now()), moves(performance.now()));
    // a placa ainda monta o programa: volta já já, e o resto da tela segue respondendo
    if (opticWaits() > waited) setTimeout(() => !gone && wake(), 40);
    else if (opticMisses() > before) retry();
    else if (tired) (clearTimeout(again), (again = tired = 0));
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
    const sig = JSON.stringify([formsKey(), next.chart, next.opts, next.map, next.ratio, next.lang, next.title, next.sub, next.source, next.prefix, next.suffix, next.edits, next.board, next.titleFont, next.fonts, next.cell, next.background, next.colors, next.font, next.heads, next.tags, next.ja, next.about, next.own]);
    if (sig !== key || before?.table !== next.table) (key = sig), (page = null), anew();
    if (before && (before.motion !== next.motion || before.chart !== next.chart || before.table !== next.table)) replay();
    wake();
  }

  function replay() {
    began = entered = performance.now();
    if (paused) paused = began;
    wake();
  }

  /** O quadro parado do que está na tela, em qualquer tamanho. */
  async function still2(w, h, { clear = false, only = '' } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const m = moment();
    m.grow = null; // no meio da entrada, a imagem sai inteira
    const P = m.at === undefined && page ? page : build(o, m.at);
    if (P.miss) throw new Error('sem gráfico');
    if (only) paint(c.getContext('2d'), w, h, o, P, m, { clear, only });
    else dress(c, o, P, m, finish, loopAt(now()), false, clear);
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
    const g = createSvgContext(w, h, { curves: !svgTextLive() });
    paint(g, w, h, o, P, m, { clear });
    return g.toBlob();
  }

  /** Cada peça com contorno, altura (0 a 1) e cor: é o que vira objeto 3D. */
  function solids() {
    const m = moment();
    const P = m.at === undefined && page ? page : build(o, m.at);
    if (P.miss) return { list: [] };
    const V = spaceOf(P.marks, { ...SPACE, ...o.space, sway: 0, full: false, zoom: 1, panX: 0, panY: 0 }, P.box, P.u);
    const n = P.ink.list.length;
    const list = [];
    // na ordem do desenho, que é a de quem está em cima de quem
    const inside = new Set(V.order);
    for (const k of P.marks) {
      if (!inside.has(k) || !V.solid(k) || list.length >= 20000) continue;
      // sombra e brilho são tinta por cima, não são peça
      if (k.see < 0.95 && /^#(0{6}|f{6})$/i.test(k.c)) continue;
      const p = outlineOf(k);
      const color = typeof k.c === 'string' ? k.c : P.ink.list[((k.c % n) + n) % n];
      if (p?.length > 2 && /^#[0-9a-f]{6}$/i.test(color || '')) list.push({ p, z: o.space?.even ? 0.4 : V.high(k), color });
    }
    return { list, W: P.W, H: P.H, bg: P.ink.bg };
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
      end: () => (fx.dispose(), fx.calm?.dispose()),
    };
  }

  const mime = () => ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || 'video/webm';

  /** Vídeo dentro das formas: na gravação ele anda quadro a quadro, junto com a arte. */
  function seek(clip, at, then) {
    clip.pause();
    const go = () => ((clip.ready = true), then());
    if (Math.abs(clip.currentTime - at) < 0.004) return go();
    clip.addEventListener('seeked', go, { once: true });
    clip.currentTime = at;
  }

  /** Vídeo de uma volta. Sai exato mesmo se o computador engasgar. */
  async function recordLoop(size, onTime, clear = false) {
    if (job || gone) return null;
    job = { cancel: null };
    const seconds = o.seconds;
    const even = (v) => Math.max(2, Math.round(v / 2) * 2);
    const [w, h] = (size || [canvas.width, canvas.height]).map(even);
    const f = filmer(w, h, clear);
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
              const clip = o.photo?.videoWidth ? o.photo : null;
              if (clip && !clip.ready) return void seek(clip, (t % clip.duration) || 0, () => (tick = requestAnimationFrame(step)));
              if (film || t - shown >= 1 / 30 - 0.004) {
                if (clip) clip.ready = false;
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
      if (o.photo?.videoWidth) o.photo.play().catch(() => {});
      job = null;
    }
  }

  return {
    setOptions,
    replay,
    render: wake,
    exportPNG,
    exportSVG,
    still: still2,
    solids,
    dressed: () => finishOn(o),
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
    /** Chamada quando os mapas acabam de chegar. */
    onGeo: (fn) => (onGeo = fn),
    geoReady,
    /** Nomes das linhas e colunas que as peças medem. */
    names: () => page?.lists || null,
    /** As caixas das peças do painel, de 0 a 1 na imagem, e a medida dele. */
    boxes: () => (page?.boxes ? page.boxes.map(([x, y, w, h]) => [x / page.W, y / page.H, w / page.W, h / page.H]) : []),
    /** Todo valor que pode ganhar ligação, do maior ao menor. */
    linkable: () => page?.linkable || [],
    board: () => (page?.board ? { x: page.board.s / page.W, y: page.board.s / page.H } : null),
    /** x e y de 0 a 1 na imagem. */
    hit(x, y) {
      if (!page || page.miss) return null;
      return hitTest(page.marks, x * page.W, y * page.H, page.u, page.space);
    },
    /** O valor que fica naquela altura da fila, do menor (0) ao maior (1), como está escrito na arte. */
    said: (q) => page?.said?.(q) ?? null,
    /** O que não coube na arte: nomes, números, e até onde a letra de cada texto cresceu. */
    fit: () => ({ ...page?.skipped, room: page?.room || {} }),
    /** Que foco deixa nítido o que está naquele ponto: 0 é o fundo, 1 é a frente. */
    focusAt(x, y) {
      if (!page || page.miss) return null;
      const [X, Y] = [x * page.W, y * page.H];
      const V = page.space;
      if (V) {
        const list = V.order.filter((m) => V.solid(m) || m.k === 'line');
        const m = hitTest(page.marks, X, Y, page.u, V);
        const i = m ? list.indexOf(m) : -1;
        return i < 0 ? Math.min(1, Math.max(0, (Y - page.box.y) / page.box.h)) : (i + 0.5) / list.length;
      }
      const m = page.marks.find((k) => k.k === 'optic' && k.kind === 'swarm');
      if (!m) return null;
      const [spin, lean, fit, cx, cy, , , , , , , far] = m.q;
      const [ca, sa, sl, cl] = [Math.cos(spin), Math.sin(spin), Math.sin(lean), Math.cos(lean)];
      const [ax, ay] = [((X - m.x) / m.w) * 2 - 1, 1 - ((Y - m.y) / m.h) * 2];
      let best = null;
      for (let i = 0; i < m.count; i++) {
        const [px, py, pz] = [m.data[i * 4], m.data[i * 4 + 1], m.data[i * 4 + 2]];
        const g = px * sa + py * ca;
        const z = g * cl - pz * sl;
        const d = 1 / (1 + far * z);
        const dx = (px * ca - py * sa) * d * fit * (m.h / m.w) * 2 + cx - ax;
        const dy = (g * sl + pz * cl) * d * fit * 2 + cy - ay;
        // perto do clique ganha; entre os do mesmo lugar, o da frente
        const cost = Math.round(Math.hypot(dx * (m.w / m.h), dy) * 40) + z * 0.4;
        if (!best || cost < best[0]) best = [cost, z];
      }
      return best && Math.min(1, Math.max(0, (1 - best[1] / 0.9) / 2));
    },
    /** A mesma pergunta pra uma grade inteira: em cada casinha só entram as peças que passam por ela. */
    hitGrid(cols, rows) {
      if (!page || page.miss) return () => null;
      if (page.space) return (x, y) => this.hit((x + 0.5) / cols, (y + 0.5) / rows);
      const [w, h] = [page.W / cols, page.H / rows];
      const box = Array.from({ length: cols * rows }, () => null);
      const loose = [];
      for (const m of page.marks) {
        if (!m.tip && !m.tips) continue;
        const p = m.k === 'line' ? m.p : m.k === 'loops' ? m.p.flat() : m.k === 'soft' ? [] : outlineOf(m);
        if (!p?.length) continue;
        const pad = Math.max(m.hit || 0, (m.w || 0) * (m.k === 'line' ? 0.5 : 0) + 8 * page.u);
        const c = m.k === 'dot' ? [m.x - pad, m.y - pad, m.x + pad, m.y + pad] : [Infinity, Infinity, -Infinity, -Infinity];
        for (const [x, y] of p) (c[0] = Math.min(c[0], x - pad)), (c[1] = Math.min(c[1], y - pad)), (c[2] = Math.max(c[2], x + pad)), (c[3] = Math.max(c[3], y + pad));
        if (!c.every(Number.isFinite)) { loose.push(m); continue; }
        for (let y = Math.max(0, Math.floor(c[1] / h)); y <= Math.min(rows - 1, Math.floor(c[3] / h)); y++) for (let x = Math.max(0, Math.floor(c[0] / w)); x <= Math.min(cols - 1, Math.floor(c[2] / w)); x++) (box[y * cols + x] ||= []).push(m);
      }
      return (x, y) => {
        const l = box[y * cols + x];
        return l || loose.length ? hitTest(loose.length ? [...(l || []), ...loose] : l, (x + 0.5) * w, (y + 0.5) * h, page.u) : null;
      };
    },
    /** O texto embaixo do ponteiro, com os quatro cantos dele (0 a 1 na imagem). */
    /** Que textos existem na peça agora. */
    textKinds: () => new Set((page?.marks || []).filter((m) => m.k === 'text').map((m) => m.tk)),
    /** O contorno de cada linha de um texto. */
    linesOf(id) {
      const list = (page?.marks || []).filter((m) => m.k === 'text' && m.id === id);
      return list.map((m) => this.textAt(0, 0, id, m)?.corners).filter(Boolean);
    },
    textAt(x, y, id = null, only = null) {
      if (!page || page.miss) return null;
      const V = page.space;
      const [X, Y] = [x * page.W, y * page.H];
      for (let i = page.marks.length - 1; i >= 0; i--) {
        const m = page.marks[i];
        if (m.k !== 'text' || (id && m.id !== id) || (only && m !== only)) continue;
        const w = measure(m.t, m.s, m.w, m.role, m.f) + (m.gap || 0) * m.s * m.t.length;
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
        return { id: m.id, role: m.role || 'label', kind: m.tk, al: m.al || 'l', w: m.w || 500, gap: m.gap || 0, c: m.c, t: m.t, head: !!m.head, corners };
      }
      return null;
    },
    /** Onde a arte cabe no papel, em partes dele: x, y, largura, altura. */
    room: () => (page?.box ? [page.box.x / page.W, page.box.y / page.H, page.box.w / page.W, page.box.h / page.H] : [0, 0, 1, 1]),
    /** Quanto a mão andou na tela, em medida de papel (no 3D o papel está deitado). */
    paperMove(dx, dy, head) {
      const V = page?.space;
      if (!V || head) return [dx, dy];
      const [a, b] = [V.back(0, 0), V.back(dx * page.W, dy * page.H)];
      return [(b[0] - a[0]) / page.W, (b[1] - a[1]) / page.H];
    },
    /** Miniatura de outro gráfico com os mesmos dados. */
    /** A Textura viva mexe em alguma coisa neste gráfico? Desenha pequeno em dois momentos e compara. */
    alive(measureArt = false) {
      // três ficam paradas sem acabamento por cima
      if (['helix', 'strips', 'sorted'].includes(o?.chart) && !finishOn(o)) return false;
      // as outras peças de arte se mexem e custam caro pra desenhar duas vezes
      if (!o?.table?.rows?.length || (CHARTS[o.chart]?.art && !measureArt) || (finishOn(o) && !measureArt)) return true;
      const mark = [key, o.fill, o.cells, o.photoUrl, o.space?.on].join('|');
      if (pulse?.mark === mark) return pulse.on;
      const art = !!CHARTS[o.chart]?.art;
      const c = document.createElement('canvas');
      c.width = 260;
      c.height = Math.max(2, Math.round(260 / o.ratio));
      const g = c.getContext('2d', { willReadFrequently: true });
      const shot = (beat) => {
        const P = build(o, undefined, art ? beat : null);
        if (P.miss) return null;
        g.setTransform(1, 0, 0, 1, 0, 0);
        paint(g, c.width, c.height, o, P, { grow: null, beat, p: 0, art });
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const [a, b] = [shot(0.12), shot(0.43)];
      if (!a || !b) return true;
      pulse = { mark, on: a.some((v, i) => Math.abs(v - b[i]) > 6) };
      return pulse.on;
    },
    /** Uma impressão do gráfico com um ajuste trocado: igual quer dizer que nada mudou. */
    sign(more = {}, opts = {}) {
      const q = { ...o, ...more };
      if (!q.table) return 0;
      const r = build({ ...q, opts: { ...q.opts, ...opts } });
      return r.miss || print(r);
    },
    thumb(c, more) {
      if (!o) return false;
      const q = { ...o, title: '', sub: '', source: '', edits: null, bare: true, ...more };
      q.ratio = c.width / c.height;
      q.opts = { ...q.opts, axis: !!more.names, values: !!more.values, legend: false };
      const at = more.time ?? null; // um momento da animação, de 0 a 1
      const art = !!CHARTS[q.chart]?.art;
      const P = build(q, undefined, art ? at : null);
      if (P.miss === 'geo') needGeo();
      if (P.miss) return P.miss;
      const m = { grow: null, beat: at, p: at || 0, art };
      const before = opticMisses();
      const waited = opticWaits();
      if (more.dressed) dress(c, { ...q, crisp: false }, P, m, (small ||= createFinish2D()), at ?? 0.3, true);
      else paint(c.getContext('2d'), c.width, c.height, q, P, m);
      return opticWaits() > waited ? 'wait' : opticMisses() > before ? 'card' : '';
    },
    /** Depois do aviso: começa de novo do zero. */
    retry() {
      anew();
      page = null;
      key = '';
      wake();
    },
    inkOf: (k) => page?.ink[k] || '#f1eec0',
    colorOf: (c) => page?.ink.list[((c % page.ink.list.length) + page.ink.list.length) % page.ink.list.length],
    destroy() {
      gone = true;
      clearTimeout(again);
      document.removeEventListener('visibilitychange', back);
      cancelAnimationFrame(raf);
      job?.cancel?.();
      finish.dispose();
      finish.calm?.dispose();
      small?.dispose();
    },
  };
}
