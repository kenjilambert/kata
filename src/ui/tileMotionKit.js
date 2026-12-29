// A seção Movimento do Azulejo e do Mosaico: as duas dividem o mesmo motor
// (core/tileMotion.js), os mesmos ajustes e os mesmos botões de vídeo e GIF.
import { steadyRecorder } from '../core/film.js';
import { getLang } from '../core/i18n.js';
import { createTileMotion, motionState, MOVES, ORDERS, FEEL, REACH } from '../core/tileMotion.js';
import { downloadBlob } from '../core/export.js';
import { videoSize, sizeFor } from '../core/exportSize.js';
import { gifOfLoop } from '../core/gifMaker.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { createSegmented } from './controls/segmented.js';
import { createSelect } from './controls/select.js';
import { createSlider } from './controls/slider.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';

const L = {
  pt: {
    title: 'Movimento', on: 'Em movimento', move: 'O que as peças fazem', order: 'Ordem', seconds: 'Duração da volta', amount: 'Peças que se mexem',
    laps: 'Voltas por vez', spread: 'Espera entre as peças', snap: 'Arrancada', bounce: 'Passa do ponto e volta', grow: 'Cresce no caminho', mess: 'Bagunça a fila', alternate: 'Metade pro outro lado', reverse: 'Fila ao contrário', calm: 'Movimento de fábrica',
    turn: 'Girar', flip: 'Virar', swap: 'Trocar', pulse: 'Pulsar', slide: 'Deslizar', build: 'Montar', elastic: 'Esticar', stretch: 'Quanto o grid estica',
    diag: 'Em diagonal', center: 'Do centro pra fora', rows: 'De cima pra baixo', random: 'Sorteada', together: 'Todas juntas',
    video: 'Vídeo', gif: 'GIF', recording: 'Gravando {n}%', making: 'Montando…', fail: 'Não deu pra gravar. Tenta de novo.',
  },
  en: {
    title: 'Motion', on: 'Moving', move: 'What the pieces do', order: 'Order', seconds: 'Loop length', amount: 'Pieces that move',
    laps: 'Turns each time', spread: 'Wait between pieces', snap: 'Kick', bounce: 'Overshoots and returns', grow: 'Grows on the way', mess: 'Mess up the queue', alternate: 'Half go the other way', reverse: 'Reverse the queue', calm: 'Reset motion',
    turn: 'Turn', flip: 'Flip', swap: 'Swap', pulse: 'Pulse', slide: 'Slide', build: 'Build', elastic: 'Stretch', stretch: 'How far the grid stretches',
    diag: 'Diagonal', center: 'From the center out', rows: 'Top to bottom', random: 'Random', together: 'All at once',
    video: 'Video', gif: 'GIF', recording: 'Recording {n}%', making: 'Building…', fail: "Couldn't record it. Try again.",
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const MIMES = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];

export const pickMotion = () => ({ ...motionState });
// pra guardar numa peça ou num link: só quando está ligado
export const packMotion = () => (motionState.on ? { motion: pickMotion() } : {});
export function restoreMotion(m) {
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
 */
export function createTileMotionKit({ host, svg, backdrop, name, hold, before, changed }) {
  const view = createTileMotion({
    size: (ratio) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const long = Math.round(Math.min(1500, Math.max(320, Math.max(host.clientWidth, host.clientHeight) * dpr)));
      return sizeFor(ratio, long);
    },
  });
  view.canvas.hidden = true;
  host.classList.add('tile-motion-host');
  host.appendChild(view.canvas);
  let busy = false;

  function sync() {
    const run = () => motionState.on && !hold?.();
    const show = () => {
      view.canvas.hidden = !run();
      host.classList.toggle('is-moving', run());
    };
    if (!run()) {
      view.stop();
      return show();
    }
    view.update(svg()).then(show);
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

  // um palco à parte, no tamanho do arquivo: a prévia segue rodando
  async function stage(size) {
    const m = createTileMotion({ size, backdrop: () => backdrop() || '#f1eec0' });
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
    sync,
    section,
    isOn: () => motionState.on,
    toggle: () => set({ on: !motionState.on }, true),
    video: () => (motionState.on && window.MediaRecorder ? saver('video', record) : null),
    gif: () => (motionState.on ? saver('gif', gif, 'gif') : null),
    studio: () => (motionState.on ? { canvas: () => view.canvas, seconds: () => motionState.seconds } : {}),
    destroy: () => view.destroy(),
  };
}

