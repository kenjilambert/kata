// Um estilo por frame: o vídeo (ou as fotos) vira uma fita, cada frame ganha um
// efeito diferente, e um acabamento só por cima junta tudo.
import { getLang } from '../../core/i18n.js';
import { createFinish2D, FINISH_ZERO } from '../../core/finish.js';
import { hexToRgb } from './dither.js';
import { steadyRecorder } from '../../core/film.js';
import { gifOfLoop } from '../../core/gifMaker.js';
import { zipFiles } from '../../core/zip.js';
import { downloadBlob } from '../../core/export.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { createButton } from '../../ui/controls/button.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createSection } from '../../ui/controls/section.js';
import { showToast } from '../../ui/toast.js';
import { isVideoFile } from '../texture/video.js';
import { STYLES, recipe, mutate } from './styles.js';
import { MAX_FRAMES, ORDERS, planReel, turnPalette, rng } from './reelPlan.js';

const L = {
  pt: {
    title: 'Um estilo por frame', video: 'Abrir vídeo', photos: 'Abrir fotos', empty: 'Abra um vídeo ou várias fotos. Cada frame ganha um estilo diferente.',
    reading: 'Lendo os frames: {n}%', fps: 'Frames por segundo', hold: 'Frames no mesmo estilo', order: 'Ordem', turn: 'Em fila', mix: 'Sorteada', blocks: 'Por partes',
    vary: 'Mudar os ajustes a cada frame', swap: 'Trocar as cores de lugar', keep: 'Foto original', styles: 'Estilos no rodízio', one: 'Estilo do frame {n}', some: 'Estilo de {n} frames',
    raw: 'Sem efeito', mine: 'O do Studio agora', luck: 'Sorte', roll: 'Sortear estilos', free: 'Voltar pro rodízio', timing: 'Ritmo', play: 'Tocar', pause: 'Pausar',
    save: 'Vídeo', zip: 'Frames', use: 'Levar pro Studio', close: 'Fechar', making: 'Gravando {n}%', gif: 'GIF {n}%', pack: 'Frames {n}%', fail: 'Não deu pra salvar. Tente de novo.', bad: 'Não deu pra abrir esse arquivo.',
    cut: 'Só entram os primeiros {n} frames.', hint: 'Clique num frame da fita pra escolher o estilo dele. Com Shift, escolha vários.', count: '{n} frames, {s} s', frame: 'Frame {n}: {s}',
  },
  en: {
    title: 'One style per frame', video: 'Open video', photos: 'Open photos', empty: 'Open a video or several photos. Each frame gets a different style.',
    reading: 'Reading frames: {n}%', fps: 'Frames per second', hold: 'Frames per style', order: 'Order', turn: 'In turn', mix: 'Shuffled', blocks: 'In parts',
    vary: 'Change settings on every frame', swap: 'Move the colors around', keep: 'Original photo', styles: 'Styles in rotation', one: 'Style for frame {n}', some: 'Style for {n} frames',
    raw: 'No effect', mine: 'The one in Studio now', luck: 'Lucky', roll: 'Shuffle styles', free: 'Back to rotation', timing: 'Timing', play: 'Play', pause: 'Pause',
    save: 'Video', zip: 'Frames', use: 'Send to Studio', close: 'Close', making: 'Recording {n}%', gif: 'GIF {n}%', pack: 'Frames {n}%', fail: 'It didn’t save. Try again.', bad: 'Couldn’t open that file.',
    cut: 'Only the first {n} frames are used.', hint: 'Click a frame in the strip to choose its style. Hold Shift to pick several.', count: '{n} frames, {s} s', frame: 'Frame {n}: {s}',
  },
};
const tl = (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, b), (L[getLang()] || L.pt)[k]);
// os que precisam de uma segunda foto ficam de fora
const LIST = STYLES.filter((s) => !s.over);
const FIRST = ['gouge', 'kata', 'papers', 'inks', 'swell', 'bands', 'topo', 'type'];
const LOOK = { fMis: 45, fInk: 14, fRough: 45, fBoil: 70, fPaper: 70, fGrain: 55, fFps: 12 };
const VIEW = 720; // lado maior na tela
const KEEP = 1600; // lado maior guardado
const make = (tag, cls, ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...kids);
  return el;
};
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const blobOf = (cv, type = 'image/png', q) => new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('sem imagem'))), type, q));
const rest = () => new Promise((r) => setTimeout(r));

// fica de uma abertura pra outra enquanto a página está aberta
let R = null;
const fresh = () => ({ frames: [], ratio: 1, fps: 8, hold: 1, order: 'turn', vary: true, swap: false, keep: 0, pool: [...FIRST], fixed: {}, seed: 1, fin: { ...FINISH_ZERO, ...LOOK } });

/**
 * @param {object} K
 * @param {object} K.eng       motor do Studio (mini, setMedia, dropMedia)
 * @param {Function} K.layer   (src) => camada nova
 * @param {Function} K.palette () => { bg, colors }
 * @param {Function} K.stack   () => efeitos do Studio agora
 * @param {Function} K.clip    () => vídeo aberto no Studio ou null
 * @param {Function} K.openClip (file) => vídeo ({ at, duration, el, close })
 * @param {Function} K.use     (file) => abre o resultado no Studio
 */
export function openReel(K) {
  R ||= fresh();
  const d = make('dialog', 'keys-dialog ph-reel');
  d.setAttribute('aria-label', tl('title'));
  const view = make('canvas', 'rl-view');
  const note = make('p', 'rl-note');
  const stage = make('div', 'rl-stage', view, note);
  const strip = make('div', 'rl-strip');
  strip.setAttribute('role', 'listbox');
  strip.setAttribute('aria-label', tl('title'));
  const panel = make('div', 'rl-panel');
  const foot = make('div', 'rl-foot');
  const info = make('span', 'rl-info');
  const finish = createFinish2D();
  // o papel é a cor mais clara do tema, igual em todos os frames
  const paper = [K.palette().bg, ...K.palette().colors].map(hexToRgb).sort((a, b) => b[0] * 0.3 + b[1] * 0.6 + b[2] * 0.1 - (a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1))[0];
  const made = new Map(); // chave → canvas do frame pronto
  let plan = [];
  let cells = [];
  let picked = new Set();
  let playing = true;
  let at = 0;
  let t0 = performance.now();
  let raf = 0;
  let work = 0;
  let gone = false;
  let busy = '';
  let reading = 0;

  const nameOf = (id) => (id === 'raw' || id === 'mine' || id === 'luck' ? tl(id) : LIST.find((s) => s.id === id)?.n[getLang() === 'en' ? 1 : 0] || id);
  const mineKey = () => JSON.stringify(K.stack());
  let mine = mineKey();
  const keyOf = (i) => {
    const p = plan[i];
    return [i, p.id, p.id === 'luck' || p.seed ? p.seed || R.seed * 100 + i : 0, R.swap ? i % 9 : 0, R.keep, p.id === 'mine' ? mine : ''].join('|');
  };
  function stackFor({ id, seed }, i) {
    if (id === 'raw') return [];
    if (id === 'luck') return recipe(rng(seed || R.seed * 100 + i));
    const base = id === 'mine' ? JSON.parse(mine) : LIST.find((s) => s.id === id)?.stack() || [];
    return seed && id !== 'mine' ? mutate(base, rng(seed)) : base;
  }
  const sizeFor = (long) => {
    const k = R.ratio >= 1 ? [long, long / R.ratio] : [long * R.ratio, long];
    return k.map((v) => Math.max(2, Math.round(v / 2) * 2));
  };
  /** Um frame com o estilo dele, no tamanho pedido. */
  async function styled(i, long, p = plan[i]) {
    const [w, h] = sizeFor(long);
    const bmp = await createImageBitmap(R.frames[i]);
    const src = canvasOf(bmp.width, bmp.height);
    src.getContext('2d').drawImage(bmp, 0, 0);
    bmp.close();
    const out = canvasOf(w, h);
    const g = out.getContext('2d');
    const stack = stackFor(p, i);
    const pal = K.palette();
    const cover = () => {
      const k = Math.max(w / src.width, h / src.height);
      g.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k);
    };
    if (stack.length) {
      K.eng.setMedia('reel', src);
      const img = K.eng.mini(w, h, { stack, layers: [K.layer('reel')], center: [0, 0], plan: null, palette: R.swap ? turnPalette(pal, i) : pal });
      if (img) g.putImageData(img, 0, 0);
      else cover();
      if (R.keep) {
        g.globalAlpha = R.keep / 100;
        cover();
        g.globalAlpha = 1;
      }
    } else cover();
    return out;
  }
  function replan() {
    const old = plan;
    plan = planReel({ ...R, n: R.frames.length });
    if (old.length !== plan.length) drawStrip();
    const live = new Set(plan.map((_, i) => keyOf(i)));
    for (const k of made.keys()) if (!live.has(k)) made.delete(k);
    paintStrip();
    pump();
  }
  // faz os frames um por vez, começando pelo que está na tela
  function pump() {
    if (work || gone || busy || !plan.length) return;
    work = 1;
    (async () => {
      try {
        while (!gone && !busy) {
          let i = -1;
          for (let k = 0; k < plan.length && i < 0; k++) {
            const j = (at + k) % plan.length;
            if (!made.has(keyOf(j))) i = j;
          }
          if (i < 0) {
            if (await sampleOne()) continue;
            break;
          }
          const key = keyOf(i);
          const cv = await styled(i, VIEW);
          if (gone) return;
          if (plan[i] && keyOf(i) === key) {
            made.set(key, cv);
            paintCell(i);
            if (!playing) kick();
          }
          await rest();
        }
      } catch (err) {
        console.error(err);
      } finally {
        work = 0;
        if (!gone) K.eng.dropMedia('reel');
      }
    })();
  }

  // cada estilo mostrado num frame de verdade, depois que a fita ficou pronta
  const samples = new Map();
  let tiles = [];
  const sampleKey = (id) => `${sampleAt()}|${id}|${id === 'mine' ? mine : ''}`;
  const sampleAt = () => Math.min(plan.length - 1, picked.size ? [...picked][0] : Math.floor(plan.length / 2));
  function paintTile(t) {
    const got = samples.get(sampleKey(t.id));
    if (got) (t.cv.getContext('2d').drawImage(got, 0, 0, t.cv.width, t.cv.height), (t.done = sampleKey(t.id)));
  }
  async function sampleOne() {
    const t = tiles.find((x) => x.done !== sampleKey(x.id));
    if (!t || !plan.length) return false;
    const key = sampleKey(t.id);
    if (!samples.has(key)) {
      if (samples.size > 400) samples.clear();
      samples.set(key, await styled(sampleAt(), 360, { id: t.id, seed: 0 }));
    }
    paintTile(t);
    return true;
  }

  // ---- a fita
  function drawStrip() {
    strip.innerHTML = '';
    cells = R.frames.map((_, i) => {
      const [w, h] = sizeFor(R.ratio >= 1 ? 120 : 90);
      const cv = canvasOf(w, h);
      const b = make('button', 'rl-cell', cv);
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.addEventListener('click', (e) => {
        if (e.shiftKey && picked.size) {
          const from = [...picked].at(-1);
          for (let k = Math.min(from, i); k <= Math.max(from, i); k++) picked.add(k);
        } else if (e.ctrlKey || e.metaKey) picked.has(i) ? picked.delete(i) : picked.add(i);
        else picked = picked.size === 1 && picked.has(i) ? new Set() : new Set([i]);
        at = i;
        setPlaying(false);
        paintStrip();
        buildPanel();
      });
      strip.append(b);
      return { b, cv, key: '' };
    });
  }
  function paintCell(i) {
    const c = cells[i];
    const got = made.get(keyOf(i));
    if (!c || !got || c.key === keyOf(i)) return;
    c.key = keyOf(i);
    c.cv.getContext('2d').drawImage(got, 0, 0, c.cv.width, c.cv.height);
  }
  function paintStrip() {
    cells.forEach((c, i) => {
      if (!plan[i]) return;
      const name = tl('frame', { n: i + 1, s: nameOf(plan[i].id) });
      c.b.title = name;
      c.b.setAttribute('aria-label', name);
      c.b.setAttribute('aria-selected', String(picked.has(i)));
      c.b.classList.toggle('is-on', picked.has(i));
      c.b.classList.toggle('is-fixed', !!R.fixed[i]);
      paintCell(i);
    });
    const n = R.frames.length;
    info.textContent = n ? tl('count', { n, s: (n / R.fps).toLocaleString(getLang(), { maximumFractionDigits: 1 }) }) : '';
  }

  // ---- a tela
  function show(target, i, img, phase, moving) {
    target.getContext('2d').drawImage(img, 0, 0, target.width, target.height);
    finish.run(target, { ...R.fin, seconds: plan.length / R.fps, paperRgb: paper }, phase, moving);
  }
  let lastAt = -1;
  function loop(now) {
    raf = 0;
    if (gone || !d.open) return;
    const n = plan.length;
    if (n && !busy) {
      const run = Math.max(0, now - t0) / 1000;
      if (playing) at = Math.floor(run * R.fps) % n;
      const img = made.get(keyOf(at));
      if (img) {
        if (view.width !== img.width || view.height !== img.height) [view.width, view.height] = [img.width, img.height];
        const secs = n / R.fps;
        show(view, at, img, (run / secs) % 1, playing);
      }
      if (lastAt !== at) {
        cells[lastAt]?.b.classList.remove('is-now');
        cells[at]?.b.classList.add('is-now');
        const b = cells[at]?.b;
        if (b && playing && !strip.matches(':hover')) strip.scrollLeft = b.offsetLeft - strip.clientWidth / 2;
        lastAt = at;
      }
    }
    if (playing) kick();
  }
  const kick = () => (raf ||= requestAnimationFrame(loop));
  function setPlaying(v) {
    playing = v;
    if (v) t0 = performance.now() - (at / R.fps) * 1000;
    playBtn.querySelector('.control-button-label').textContent = tl(v ? 'pause' : 'play');
    kick();
  }

  // ---- entrada
  function sayNote() {
    note.textContent = reading ? tl('reading', { n: Math.round(reading * 100) }) : R.frames.length ? '' : tl('empty');
    note.hidden = !note.textContent;
    view.hidden = !R.frames.length;
    foot.classList.toggle('is-off', !R.frames.length || !!reading);
  }
  const shrink = (el, w, h) => {
    const k = Math.min(1, KEEP / Math.max(w, h));
    const cv = canvasOf(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
    cv.getContext('2d').drawImage(el, 0, 0, cv.width, cv.height);
    return blobOf(cv, 'image/jpeg', 0.93);
  };
  function take(frames, ratio) {
    R.frames = frames;
    R.ratio = Math.min(4, Math.max(0.25, ratio));
    R.fixed = {};
    picked = new Set();
    made.clear();
    samples.clear();
    plan = [];
    at = 0;
    replan();
    buildPanel();
    setPlaying(true);
  }
  let source = R.source || null; // de onde saíram os frames, pra reler noutro ritmo
  async function readVideo(open, own) {
    if (reading) return;
    reading = 0.001;
    sayNote();
    let v = null;
    try {
      v = await open();
      const all = Math.max(1, Math.floor(v.duration() * R.fps));
      const n = Math.min(MAX_FRAMES, all);
      const was = v.isPlaying();
      v.setPlaying(false);
      const out = [];
      for (let i = 0; i < n && !gone; i++) {
        await v.at((i + 0.5) / R.fps);
        out.push(await shrink(v.el, v.el.videoWidth, v.el.videoHeight));
        reading = (i + 1) / n;
        sayNote();
      }
      if (!own && was) v.setPlaying(true);
      if (gone) return;
      source = { open, own };
      R.source = own ? source : null;
      reading = 0;
      if (all > n) showToast(tl('cut', { n }));
      take(out, v.el.videoWidth / v.el.videoHeight);
    } catch (err) {
      console.warn('Frames', err);
      if (!gone) showToast(tl('bad'), { kind: 'error' });
    } finally {
      reading = 0;
      if (own) v?.close();
      if (!gone) sayNote();
    }
  }
  async function readPhotos(files) {
    if (reading) return;
    const list = files.slice(0, MAX_FRAMES);
    const out = [];
    let ratio = 0;
    for (const [i, f] of list.entries()) {
      try {
        const b = await createImageBitmap(f);
        ratio ||= b.width / b.height;
        out.push(await shrink(b, b.width, b.height));
        b.close();
      } catch {
        // uma foto que não abre não derruba as outras
      }
      reading = (i + 1) / list.length;
      sayNote();
    }
    reading = 0;
    source = R.source = null;
    if (!out.length) showToast(tl('bad'), { kind: 'error' });
    else {
      if (files.length > list.length) showToast(tl('cut', { n: list.length }));
      take(out, ratio);
    }
    sayNote();
  }
  const pick = (accept, many, go) => {
    const inp = Object.assign(document.createElement('input'), { type: 'file', accept, multiple: many });
    inp.className = 'rl-file';
    inp.addEventListener('change', () => inp.files.length && go([...inp.files]));
    return inp;
  };
  const getFiles = (files) => {
    const v = files.find(isVideoFile);
    if (v) readVideo(() => K.openClip(v), true);
    else if (files.length) readPhotos(files.filter((f) => /^image\//.test(f.type)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
  };
  const inV = pick('video/*,.mov,.mkv', false, getFiles);
  const inP = pick('image/*', true, getFiles);

  // ---- painel
  function buildPanel() {
    const top = panel.scrollTop;
    panel.innerHTML = '';
    const n = picked.size;
    const chosen = n ? new Set([...picked].map((i) => plan[i]?.id)) : new Set(R.pool);
    const chips = make('div', 'rl-chips');
    const [tw, th] = sizeFor(R.ratio >= 1 ? 176 : 150);
    tiles = [];
    for (const id of ['raw', ...(JSON.parse(mine).length ? ['mine'] : []), 'luck', ...LIST.map((s) => s.id)]) {
      const cv = canvasOf(tw, th);
      const b = make('button', 'rl-tile', cv, make('span', '', nameOf(id)));
      tiles.push({ id, cv, done: '' });
      if (plan.length) paintTile(tiles.at(-1));
      b.type = 'button';
      b.classList.toggle('is-on', chosen.has(id));
      b.setAttribute('aria-pressed', String(chosen.has(id)));
      b.addEventListener('click', () => {
        if (n) for (const i of picked) R.fixed[i] = id;
        else if (!R.pool.includes(id)) R.pool.push(id);
        else if (R.pool.length > 1) R.pool = R.pool.filter((x) => x !== id);
        const y = chips.scrollTop;
        replan();
        buildPanel();
        panel.querySelector('.rl-chips').scrollTop = y;
        pump();
      });
      chips.append(b);
    }
    const under = n
      ? createButton({ label: tl('free'), onClick: () => { for (const i of picked) delete R.fixed[i]; picked = new Set(); replan(); buildPanel(); } }).el
      : createButton({ label: tl('roll'), onClick: () => {
          R.seed = 1 + Math.floor(Math.random() * 9999);
          R.pool = LIST.map((s) => s.id).sort(() => Math.random() - 0.5).slice(0, 8);
          replan();
          buildPanel();
        } }).el;
    const slide = (k, min, max, step, after = replan, suffix = '') => createSlider({ label: tl(k), min, max, step, value: R[k], suffix, onChange: (v) => ((R[k] = v), after()) }).el;
    let again = 0;
    const speed = () => {
      paintStrip();
      setPlaying(playing);
      // o vídeo é lido de novo no ritmo novo; foto não muda
      clearTimeout(again);
      if (source) again = setTimeout(() => !gone && !busy && readVideo(source.open, source.own), 500);
    };
    const hint = make('p', 'control-hint', tl('hint'));
    panel.append(
      createSection(n > 1 ? tl('some', { n }) : n ? tl('one', { n: [...picked][0] + 1 }) : tl('styles'), [chips, under, hint], { id: 'rl-styles' }),
      createSection(tl('timing'), [
        slide('fps', 1, 24, 1, speed),
        slide('hold', 1, 48, 1),
        createSegmented({ label: tl('order'), options: ORDERS.map((v) => ({ value: v, label: tl(v) })), value: R.order, onChange: (v) => ((R.order = v), replan()) }).el,
        createToggleSwitch({ label: tl('vary'), value: R.vary, onChange: (v) => ((R.vary = v), replan()) }).el,
        createToggleSwitch({ label: tl('swap'), value: R.swap, onChange: (v) => ((R.swap = v), replan()) }).el,
        slide('keep', 0, 100, 1, replan, '%'),
      ], { id: 'rl-timing' }),
      createFinishSection({ state: R.fin, update: kick, rebuild: buildPanel, over: false, moves: () => true })
    );
    panel.scrollTop = top;
    pump();
  }

  // ---- saída
  const label = (b, text) => (b.querySelector('.control-button-label').textContent = text);
  async function job(b, word, run) {
    if (busy || reading || !plan.length) return;
    busy = word;
    const was = b.querySelector('.control-button-label').textContent;
    foot.classList.add('is-busy');
    const say = (p) => label(b, tl(word, { n: Math.round(p * 100) }));
    say(0);
    try {
      while (work) await rest(); // o frame que estava no meio termina antes
      await run(say);
    } catch (err) {
      console.error(err);
      if (!gone) showToast(tl('fail'), { kind: 'error' });
    } finally {
      busy = '';
      label(b, was);
      foot.classList.remove('is-busy');
      if (!gone) K.eng.dropMedia('reel'), (t0 = performance.now() - (at / R.fps) * 1000), kick(), pump();
    }
  }
  const outLong = () => {
    // 1080 no lado menor, sem inventar pixel demais
    const k = R.ratio >= 1 ? 1080 * R.ratio : 1080 / R.ratio;
    return Math.min(1920, k);
  };
  /** Desenha o instante p (0 a 1) já com o acabamento. Só refaz o frame quando ele muda. */
  function player(long) {
    const [w, h] = sizeFor(long);
    const cv = canvasOf(w, h);
    let has = -1;
    let img = null;
    return {
      cv,
      need: (p) => Math.min(plan.length - 1, Math.floor(p * plan.length + 1e-6)) !== has,
      async load(p) {
        const i = Math.min(plan.length - 1, Math.floor(p * plan.length + 1e-6));
        if (i !== has) (img = await styled(i, long)), (has = i);
      },
      draw(p) {
        show(cv, has, img, p, true);
        return cv;
      },
    };
  }
  async function film(say) {
    const P = player(outLong());
    const secs = plan.length / R.fps;
    // vídeo curtinho repete até dar três segundos
    const turns = Math.max(1, Math.ceil(3 / secs));
    const long = secs * turns;
    await P.load(0);
    P.draw(0);
    const rec0 = steadyRecorder(P.cv, { bits: 24e6 });
    const stream = rec0?.stream || P.cv.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const mimeType = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
    const rec = rec0 || new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2e7 });
    const chunks = [];
    const end = new Promise((ok, no) => {
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onerror = (e) => no(e.error || new Error('gravação'));
      rec.onstop = () => (chunks.length ? ok() : no(new Error('vazio')));
    });
    rec.start();
    const begin = performance.now();
    for (;;) {
      if (gone) return rec.stop(), null;
      if (!rec.busy) {
        const t = rec0 ? rec0.count() : (performance.now() - begin) / 1000;
        if (t >= long) break;
        const p = (t / secs) % 1;
        if (P.need(p)) await P.load(p);
        P.draw(p);
        track.requestFrame?.();
        say(t / long);
      }
      await new Promise((r) => requestAnimationFrame(r));
    }
    rec.stop();
    await end;
    const type = rec.mimeType || mimeType || 'video/webm';
    return new File(chunks, `kata-frames.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`, { type });
  }
  const playBtn = createButton({ label: tl('pause'), onClick: () => setPlaying(!playing) }).el;
  const vidBtn = createButton({ label: tl('save'), variant: 'primary', onClick: () => job(vidBtn, 'making', async (say) => { const f = await film(say); if (f) downloadBlob(f, f.name); }) }).el;
  const gifBtn = createButton({ label: 'GIF', onClick: () => job(gifBtn, 'gif', async (say) => {
    const P = player(720);
    const blob = await gifOfLoop({ frame: async (p) => (await P.load(p), P.draw(p)), seconds: plan.length / R.fps, ratio: R.ratio, onTime: say });
    downloadBlob(blob, 'kata-frames.gif');
  }) }).el;
  const zipBtn = createButton({ label: tl('zip'), onClick: () => job(zipBtn, 'pack', async (say) => {
    const P = player(outLong());
    const files = [];
    for (let i = 0; i < plan.length && !gone; i++) {
      const p = i / plan.length;
      await P.load(p);
      files.push({ name: `kata-${String(i + 1).padStart(3, '0')}.png`, blob: await blobOf(P.draw(p)) });
      say((i + 1) / plan.length);
    }
    downloadBlob(await zipFiles(files), 'kata-frames.zip');
  }) }).el;
  const useBtn = createButton({ label: tl('use'), onClick: () => job(useBtn, 'making', async (say) => { const f = await film(say); if (f) (d.close(), K.use(f)); }) }).el;
  zipBtn.title = 'PNG (.zip)';
  foot.append(playBtn, info, make('div', 'rl-out', useBtn, zipBtn, gifBtn, vidBtn));

  const x = make('button', 'rl-x', '×');
  x.type = 'button';
  x.setAttribute('aria-label', tl('close'));
  x.addEventListener('click', () => d.close());
  const openV = createButton({ label: tl('video'), onClick: () => inV.click() }).el;
  const openP = createButton({ label: tl('photos'), onClick: () => inP.click() }).el;
  d.append(make('div', 'rl-top', make('h2', '', tl('title')), make('div', 'rl-in', openV, openP, inV, inP), x), make('div', 'rl-main', make('div', 'rl-left', stage, strip, foot), panel));
  d.addEventListener('dragover', (e) => (e.preventDefault(), e.stopPropagation()));
  d.addEventListener('drop', (e) => (e.preventDefault(), e.stopPropagation(), getFiles([...e.dataTransfer.files])));
  d.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === ' ' && !e.target.closest('button,input,[role=slider],[role=switch]')) (e.preventDefault(), setPlaying(!playing));
  });
  // Esc solta a escolha primeiro e só depois fecha
  d.addEventListener('cancel', (e) => picked.size && (e.preventDefault(), (picked = new Set()), paintStrip(), buildPanel()));
  d.addEventListener('close', () => {
    gone = true;
    cancelAnimationFrame(raf);
    finish.dispose();
    K.eng.dropMedia('reel');
    d.remove();
  });
  document.body.append(d);
  d.showModal();
  buildPanel();
  sayNote();
  if (R.frames.length) (plan = []), replan(), setPlaying(true);
  else if (K.clip()) readVideo(async () => K.clip(), false);
  return d;
}
