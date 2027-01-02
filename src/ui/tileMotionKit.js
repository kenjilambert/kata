// A seção Movimento do Azulejo e do Mosaico: as duas dividem o mesmo motor
// (core/tileMotion.js), os mesmos ajustes e os mesmos botões de vídeo e GIF.
import { steadyRecorder } from '../core/film.js';
import { getLang, words } from '../core/i18n.js';
import { createTileMotion, motionState, MOVES, ORDERS, FEEL, REACH } from '../core/tileMotion.js';
import { downloadBlob } from '../core/export.js';
import { videoSize, sizeFor } from '../core/exportSize.js';
import { gifOfLoop } from '../core/gifMaker.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { createSegmented } from './controls/segmented.js';
import { createSelect } from './controls/select.js';
import { createSlider } from './controls/slider.js';
import { createFinish2D, finishOn, FINISH_ZERO, FINISH_RANGES } from '../core/finish.js';
import { createFinishSection } from './finishSection.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';

const L = {
  pt: {
    title: 'Movimento', on: 'Movimento', move: 'O que as peças fazem', order: 'Ordem', seconds: 'Duração da volta', amount: 'Peças que se mexem',
    laps: 'Voltas por vez', spread: 'Espera entre as peças', snap: 'Arrancada', bounce: 'Passa do ponto e volta', grow: 'Cresce no caminho', mess: 'Bagunça a fila', alternate: 'Metade pro outro lado', reverse: 'Fila ao contrário', calm: 'Movimento de fábrica',
    turn: 'Girar', flip: 'Virar', swap: 'Trocar', pulse: 'Pulsar', slide: 'Deslizar', build: 'Montar', elastic: 'Esticar', stretch: 'Quanto o grid estica',
    diag: 'Em diagonal', center: 'Do centro pra fora', rows: 'De cima pra baixo', random: 'Sorteada', together: 'Todas juntas',
    video: 'Vídeo', gif: 'GIF', recording: 'Gravando {n}%', making: 'Montando…', fail: 'Não deu pra gravar. Tenta de novo.',
  },
  en: {
    title: 'Motion', on: 'Motion', move: 'What the pieces do', order: 'Order', seconds: 'Loop length', amount: 'Pieces that move',
    laps: 'Turns each time', spread: 'Wait between pieces', snap: 'Kick', bounce: 'Overshoots and returns', grow: 'Grows on the way', mess: 'Mess up the queue', alternate: 'Half go the other way', reverse: 'Reverse the queue', calm: 'Reset motion',
    turn: 'Turn', flip: 'Flip', swap: 'Swap', pulse: 'Pulse', slide: 'Slide', build: 'Build', elastic: 'Stretch', stretch: 'How far the grid stretches',
    diag: 'Diagonal', center: 'From the center out', rows: 'Top to bottom', random: 'Random', together: 'All at once',
    video: 'Video', gif: 'GIF', recording: 'Recording {n}%', making: 'Building…', fail: "Couldn't record it. Try again.",
  },
};
const tl = (k) => words(L)[k];
const MIMES = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];

// os efeitos por cima do desenho: cada aba tem os dela, e viajam junto do movimento
const FX = {};
let fx = (FX[''] = { ...FINISH_ZERO });
const packFx = () => Object.fromEntries(Object.entries(fx).filter(([k, v]) => v !== FINISH_ZERO[k]));
export const pickMotion = () => ({ ...motionState, ...(finishOn(fx) ? { fx: packFx() } : {}) });
// pra guardar numa peça ou num link: só quando tem algo ligado
export const packMotion = () => (motionState.on || finishOn(fx) ? { motion: pickMotion() } : {});
export function restoreMotion(m) {
  const own = m?.fx && typeof m.fx === 'object' ? m.fx : {};
  for (const [k, def] of Object.entries(FINISH_ZERO)) {
    const [lo, hi] = FINISH_RANGES[k] || [0, 0];
    fx[k] = Number.isFinite(own[k]) ? Math.max(lo, Math.min(hi, own[k])) : def;
  }
  if (!m || typeof m !== 'object') return;
  motionState.on = m.on === true;
  if (MOVES.includes(m.move)) motionState.move = m.move;
  if (ORDERS.includes(m.order)) motionState.order = m.order;
  if (m.seconds >= 1 && m.seconds <= 20) motionState.seconds = m.seconds;
  if (m.amount >= 0.01 && m.amount <= 1) motionState.amount = m.amount;
  // link ou peça antiga não traz estes: valem os de fábrica
  for (const [k, [lo, hi]] of Object.entries(REACH)) motionState[k] = Number.isFinite(m[k]) ? Math.max(lo, Math.min(hi, k === 'laps' ? Math.round(m[k]) : m[k])) : FEEL[k];
  motionState.alternate = m.alternate === true;
  motionState.reverse = m.reverse === true;
}

/**
 * @param {object} o
 * @param {HTMLElement} o.host        a caixa da prévia: o canvas cobre ela
 * @param {() => string} o.svg        o desenho atual
 * @param {() => string|null} o.backdrop  cor de trás no vídeo quando não há fundo
 * @param {string} o.name             nome dos arquivos
 * @param {() => boolean} [o.hold]    true quando a prévia tem que ficar parada
 * @param {() => void} [o.before]     antes de mudar (histórico)
 * @param {() => void} o.changed      refaz o painel e registra a mudança
 * @param {string} o.tab              de quem são os efeitos
 * @param {(canvas: HTMLCanvasElement|null) => void} [o.treated]  a peça parada com os efeitos, ou null sem eles
 */
export function createTileMotionKit({ host, svg, backdrop, name, hold, before, changed, tab = '', treated, paper }) {
  fx = FX[tab] ||= { ...FINISH_ZERO };
  const own = fx;
  const gpu = createFinish2D();
  // a cor de trás é a da peça, não a que cair no canto
  const look = () => {
    const [, r, g, b] = /^#(..)(..)(..)/.exec(paper?.() || '') || [];
    return b ? { ...own, paperRgb: [r, g, b].map((x) => parseInt(x, 16) / 255) } : own;
  };
  const view = createTileMotion({
    size: (ratio) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const long = Math.round(Math.min(1500, Math.max(320, Math.max(host.clientWidth, host.clientHeight) * dpr)));
      return sizeFor(ratio, long);
    },
    after: (canvas, p) => gpu.run(canvas, look(), p, true),
  });
  view.canvas.hidden = true;
  host.classList.add('tile-motion-host');
  host.appendChild(view.canvas);
  let busy = false;

  // parada: o desenho vira imagem uma vez só, e mexer no efeito refaz só o efeito
  let base = null;
  let baseOf = '';
  let turn = 0;
  async function paintStill() {
    const mine = ++turn;
    const text = svg();
    if (!text) return;
    const [, vw, vh] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(text) || [0, 1, 1];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = sizeFor(vw / vh, Math.round(Math.min(2000, Math.max(320, Math.max(host.clientWidth, host.clientHeight) * dpr))));
    const key = `${w}x${h}${text}`;
    if (baseOf !== key) {
      const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
      } catch {
        return;
      } finally {
        URL.revokeObjectURL(url);
      }
      if (mine !== turn) return;
      base = Object.assign(document.createElement('canvas'), { width: w, height: h });
      base.getContext('2d').drawImage(img, 0, 0, w, h);
      baseOf = key;
    }
    const cv = view.canvas;
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'copy';
    g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'source-over';
    gpu.run(cv, look(), 0, false);
    treated?.(cv);
  }

  /** O mesmo efeito numa imagem pronta: PNG, miniatura, cópia. */
  function dressCanvas(c) {
    if (!finishOn(own)) return c;
    const once = createFinish2D();
    once.run(c, look(), 0, false);
    once.dispose();
    return c;
  }
  async function dress(blob) {
    const png = await blob;
    if (!finishOn(own)) return png;
    const img = await createImageBitmap(png);
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    c.getContext('2d').drawImage(img, 0, 0);
    img.close();
    dressCanvas(c);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar PNG'))), 'image/png'));
  }
  async function dressUrl(job) {
    const url = await job;
    if (!url || !finishOn(own)) return url;
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
    c.getContext('2d').drawImage(img, 0, 0);
    return dressCanvas(c).toDataURL('image/jpeg', 0.85);
  }

  function sync() {
    const run = () => motionState.on && !hold?.();
    const show = () => {
      const on = run() || finishOn(own);
      view.canvas.hidden = !on;
      host.classList.toggle('is-moving', on && !hold?.());
      host.classList.toggle('is-treated', on && !!hold?.()); // arrastando bloco: o desenho embaixo segue recebendo o dedo
    };
    if (!run()) {
      view.stop();
      if (finishOn(own)) return void paintStill().then(show);
      turn++;
      base = null;
      baseOf = '';
      treated?.(null);
      return show();
    }
    turn++;
    view.update(svg()).then(() => (show(), treated?.(null)));
    view.start();
  }

  function set(patch, rebuild) {
    before?.();
    Object.assign(motionState, patch);
    if ('on' in patch || 'move' in patch) view.restart();
    if ('on' in patch) sync();
    changed(rebuild);
  }

  function section(options = {}) {
    const items = [createToggleSwitch({ label: tl('on'), value: motionState.on, onChange: (on) => set({ on }, true) }).el];
    if (motionState.on) {
      items.push(
        createSegmented({ label: tl('move'), options: MOVES.map((v) => ({ value: v, label: tl(v) })), value: motionState.move, onChange: (move) => set({ move }, true) }).el,
        createSelect({ label: tl('order'), options: ORDERS.map((v) => ({ value: v, label: tl(v) })), value: motionState.order, onChange: (order) => set({ order }, true) }).el,
        createSlider({ label: tl('seconds'), min: 1, max: 20, step: 1, value: motionState.seconds, formatValue: (v) => `${v} s`, onChange: (v) => (motionState.seconds = v, changed(false)) }).el,
        createSlider({ label: tl(motionState.move === 'elastic' ? 'stretch' : 'amount'), min: 1, max: 100, step: 1, value: Math.round(motionState.amount * 100), formatValue: (v) => `${v}%`, onChange: (v) => (motionState.amount = v / 100, changed(false)) }).el
      );
      items[1].classList.add('tile-moves');
      const mv = motionState.move;
      const pct = (k) => createSlider({ label: tl(k), min: Math.round(REACH[k][0] * 100), max: Math.round(REACH[k][1] * 100), step: 1, value: Math.round(motionState[k] * 100), soft: k === 'bounce', formatValue: (v) => `${k === 'grow' && v > 0 ? '+' : ''}${v}%`, onChange: (v) => (motionState[k] = v / 100, changed(false)) }).el;
      const flag = (k) => createToggleSwitch({ label: tl(k), value: motionState[k], onChange: (v) => set({ [k]: v }) }).el;
      if (mv === 'elastic') return createSection(tl('title'), [...items, flag('reverse')], { ...options, id: 'tile-motion', lead: true });
      if (!['swap', 'build'].includes(mv)) items.push(createSlider({ label: tl('laps'), min: 1, max: 6, step: 1, value: motionState.laps, formatValue: (v) => `${v}`, onChange: (v) => (motionState.laps = v, changed(false)) }).el);
      if (motionState.order !== 'together') items.push(pct('spread'), pct('mess'));
      items.push(pct('snap'));
      if (mv !== 'build') items.push(pct('bounce'));
      if (!['build', 'pulse', 'slide'].includes(mv)) items.push(pct('grow'));
      if (mv === 'turn' || mv === 'flip') items.push(flag('alternate'));
      if (motionState.order !== 'together') items.push(flag('reverse'));
      items.push(createButton({ label: tl('calm'), onClick: () => set({ ...FEEL }, true) }).el);
    }
    return createSection(tl('title'), items, { ...options, id: 'tile-motion', lead: true });
  }

  // arrastar um efeito é uma mudança só no histórico
  let was = { ...own };
  let drag = 0;
  function moved(peek) {
    if (peek) return sync(); // só olhando sem os efeitos
    if (!drag) {
      const now = { ...own };
      Object.assign(own, was);
      before?.();
      Object.assign(own, now);
    }
    clearTimeout(drag);
    drag = setTimeout(() => ((drag = 0), (was = { ...own })), 500);
    sync();
    changed(false);
  }
  const effects = () => createFinishSection({ state: own, update: moved, rebuild: () => changed(true), svg: true, moves: () => motionState.on });

  // um palco à parte, no tamanho do arquivo: a prévia segue rodando
  async function stage(size) {
    const fin = createFinish2D();
    const m = createTileMotion({ size, backdrop: () => backdrop() || '#f1eec0', after: (canvas, p) => fin.run(canvas, look(), p, true) });
    const end = m.destroy;
    m.destroy = () => (fin.dispose(), end());
    await m.update(svg());
    m.draw(0);
    return m;
  }
  const ratioNow = () => {
    const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg()) || [0, 1, 1];
    return w / h;
  };

  async function record(onTime) {
    let type = MIMES.find((m) => window.MediaRecorder?.isTypeSupported(m));
    if (!type) throw new Error('sem gravação');
    const m = await stage((r) => videoSize(r) || sizeFor(r, 900).map((v) => v & ~1));
    const film = steadyRecorder(m.canvas);
    if (film) type = film.mimeType;
    const stream = film?.stream || m.canvas.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const rec = film || new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 16e6 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const ended = new Promise((res, rej) => ((rec.onstop = res), (rec.onerror = () => rej(rec.error))));
    rec.start();
    const total = motionState.seconds;
    const n = Math.round(total * (film ? 60 : 30));
    const t0 = performance.now();
    for (let i = 0; i < n && host.isConnected; i++) {
      m.draw(i / n);
      track.requestFrame();
      onTime(i / n);
      const wait = film ? 0 : t0 + ((i + 1) * 1000) / 30 - performance.now();
      do await new Promise((r) => setTimeout(r, Math.max(0, wait)));
      while (film?.busy);
    }
    rec.stop();
    await ended;
    track.stop();
    m.destroy();
    return new Blob(chunks, { type: type.split(';')[0] });
  }

  async function gif(onTime) {
    const m = await stage((r) => sizeFor(r, 960));
    const blob = await gifOfLoop({ frame: (p) => (m.draw(p), m.canvas), seconds: motionState.seconds, ratio: ratioNow(), background: backdrop() || '#f1eec0', onTime });
    m.destroy();
    return blob;
  }

  function saver(key, run, ext) {
    const b = createButton({
      label: tl(key),
      variant: key === 'video' ? 'primary' : undefined,
      onClick: async () => {
        if (busy) return;
        busy = true;
        // o painel pode ser refeito no meio: pinta sempre o botão que está nele
        const now = () => document.querySelector(`.tm-${key}`);
        const say = (text) => now() && (now().querySelector('.control-button-label').textContent = text);
        try {
          const blob = await run((p) => {
            now()?.classList.add('is-busy');
            say(p >= 1 ? tl('making') : tl('recording').replace('{n}', Math.round(p * 100)));
          });
          if (!host.isConnected) return;
          if (!blob?.size) throw new Error('vazio');
          downloadBlob(blob, `${name}.${ext || (blob.type.includes('mp4') ? 'mp4' : 'webm')}`);
        } catch (err) {
          console.error(err);
          if (host.isConnected) showToast(tl('fail'), { kind: 'error' });
        } finally {
          busy = false;
          now()?.classList.remove('is-busy');
          say(tl(key));
        }
      },
    });
    b.el.classList.add(`tm-${key}`);
    return b;
  }

  return {
    sync() {
      if (!drag) was = { ...own };
      sync();
    },
    section,
    effects,
    dress,
    dressUrl,
    dressCanvas,
    /** Um visual pronto começa sem efeito nenhum. */
    clearEffects: () => Object.assign(own, FINISH_ZERO),
    isOn: () => motionState.on,
    toggle: () => set({ on: !motionState.on }, true),
    video: () => (motionState.on && window.MediaRecorder ? saver('video', record) : null),
    gif: () => (motionState.on ? saver('gif', gif, 'gif') : null),
    studio: () => (motionState.on ? { canvas: () => view.canvas, seconds: () => motionState.seconds } : {}),
    destroy: () => (turn++, gpu.dispose(), view.destroy()),
  };
}

