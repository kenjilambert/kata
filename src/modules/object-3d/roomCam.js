// A tela de escanear o cômodo: a câmera de trás inteira, uma mira no meio e três
// passos. 1: os cantos do chão. 2: a quina do teto. 3: girar no lugar pra
// fotografar. A conta é toda do roomScan.js e nada sai do aparelho.
import { cameraAxes, project, floorHit, floorPlan, ceilingAt, surfaces, lookPoints, sees, buildRoom } from './roomScan.js';
import { words, getLang } from '../../core/i18n.js';

const L = {
  pt: {
    title: 'Escanear o cômodo', close: 'Fechar', undo: 'Desfazer', next: 'Próximo', done: 'Pronto', skip: 'Pular',
    corners: 'Cantos do chão', cornersHow: 'Fique no meio do cômodo. Mire num canto do chão e toque em Marcar. Faça isso em cada canto. Se um móvel tapar, mire onde o canto estaria.',
    mark: 'Marcar', marked: 'marcados', tall: 'Altura do celular', less: 'Diminuir', more: 'Aumentar',
    top: 'Altura do teto', topHow: 'Mire na linha onde a parede encontra o teto e toque em Marcar.',
    photo: 'Fotos das paredes', photoHow: 'Gire devagar no mesmo lugar, olhando do chão ao teto. O Kata fotografa sozinho.', seen: 'do cômodo visto',
    slow: 'Mais devagar', up: 'Aponte mais pra baixo', down: 'Aponte mais pra cima, na quina do teto', building: 'Montando o cômodo…',
  },
  en: {
    title: 'Scan the room', close: 'Close', undo: 'Undo', next: 'Next', done: 'Done', skip: 'Skip',
    corners: 'Floor corners', cornersHow: 'Stand in the middle of the room. Aim at a floor corner and tap Mark. Repeat for every corner. If furniture is in the way, aim where the corner would be.',
    mark: 'Mark', marked: 'marked', tall: 'Phone height', less: 'Decrease', more: 'Increase',
    top: 'Ceiling height', topHow: 'Aim at the line where the wall meets the ceiling and tap Mark.',
    photo: 'Wall photos', photoHow: 'Turn slowly on the spot, looking from floor to ceiling. Kata takes the photos by itself.', seen: 'of the room seen',
    slow: 'Slower', up: 'Aim lower', down: 'Aim higher, at the edge of the ceiling', building: 'Building the room…',
  },
};
const fail = (code, cause) => Object.assign(new Error(code, { cause }), { code });
const SHOTS = 90;
const LONG = 720; // lado comprido de cada foto guardada

/** celular com câmera e sensor de inclinação (iPhone e Android). */
export const canScanRoom = () => matchMedia('(pointer: coarse)').matches && !!navigator.mediaDevices?.getUserMedia && 'DeviceOrientationEvent' in window;

/** abre a câmera e escaneia. Devolve { parts, name }, ou undefined se a pessoa fechou. */
export async function scanRoom({ colors }) {
  const w = (k) => words(L)[k];
  // o iPhone só libera o sensor dentro do toque: tem que ser a primeira coisa
  const ask = window.DeviceOrientationEvent.requestPermission;
  if (ask && (await ask.call(window.DeviceOrientationEvent).catch(() => 'denied')) !== 'granted') throw fail('room_sensor');

  const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, ...(text ? { textContent: text } : {}) });
  const btn = (cls, text, on) => {
    const b = make('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', on);
    return b;
  };
  const root = make('div', 'rc');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', w('title'));
  root.lang = getLang();
  const view = make('canvas', 'rc-view');
  const top = make('div', 'rc-top');
  const name = make('b', 'rc-name');
  const step = make('span', 'rc-step');
  let finish;
  const over = new Promise((ok) => (finish = ok));
  const x = btn('rc-x', '×', () => finish(null));
  x.setAttribute('aria-label', w('close'));
  top.append(step, name, x);
  const foot = make('div', 'rc-foot');
  const how = make('p', 'rc-how');
  const say = make('p', 'rc-say');
  say.setAttribute('aria-live', 'polite');
  const tools = make('div', 'rc-tools');
  foot.append(how, tools, say);
  root.append(view, top, foot);

  let stream = null;
  let raf = 0;
  let cam = null;
  let last = null;
  let calm = 0; // graus por segundo
  let mode = 0;
  let tall = 1.4;
  let high = 2.6;
  const aims = []; // pra onde a mira apontava em cada canto: a altura pode mudar depois
  const shots = [];
  let spots = [];
  let seen = [];
  let busy = false;
  let hint = 0;
  const tell = (t) => {
    say.textContent = t;
    clearTimeout(hint);
    hint = setTimeout(() => (say.textContent = ''), 1800);
  };
  const corners = () => aims.map((f) => floorHit(f, tall)).filter(Boolean);
  const buzz = () => navigator.vibrate?.(12);

  const read = (e) => {
    if (e.beta == null) return;
    const now = performance.now();
    const next = cameraAxes(e, screen.orientation?.angle ?? window.orientation ?? 0);
    if (last) {
      const turn = (Math.acos(Math.min(1, next.fwd[0] * last.fwd[0] + next.fwd[1] * last.fwd[1] + next.fwd[2] * last.fwd[2])) * 180) / Math.PI;
      const dt = Math.max(1, now - last.t);
      if (dt >= 40) {
        calm = calm * 0.5 + ((turn / dt) * 1000) * 0.5;
        last = { ...next, t: now };
      }
    } else last = { ...next, t: now };
    cam = next;
  };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    finish(null);
  };

  function paint() {
    const [title, text] = [[w('corners'), w('cornersHow')], [w('top'), w('topHow')], [w('photo'), w('photoHow')]][mode];
    step.textContent = `${mode + 1}/3`;
    name.textContent = title;
    how.textContent = text;
    const go = (n) => ((mode = n), n === 2 && ready(), paint());
    if (mode === 0) {
      const row = make('div', 'rc-tall');
      const val = make('span', 'rc-val', `${tall.toLocaleString(getLang(), { minimumFractionDigits: 2 })} m`);
      const move = (d) => () => ((tall = Math.min(2.2, Math.max(0.6, Math.round((tall + d) * 20) / 20))), paint());
      const [a, b] = [btn('rc-nudge', '−', move(-0.05)), btn('rc-nudge', '+', move(0.05))];
      a.setAttribute('aria-label', w('less'));
      b.setAttribute('aria-label', w('more'));
      row.append(make('span', '', w('tall')), a, val, b);
      const undo = btn('rc-side', w('undo'), () => (aims.pop(), paint()));
      undo.disabled = !aims.length;
      const next = btn('rc-side is-next', w('next'), () => go(1));
      next.disabled = corners().length < 3;
      const mark = btn('rc-mark', w('mark'), () => {
        if (!cam || !floorHit(cam.fwd, tall)) return tell(w('up'));
        aims.push(cam.fwd);
        buzz();
        paint();
        tell(`${aims.length} ${w('marked')}`);
      });
      tools.replaceChildren(row, undo, mark, next);
    } else if (mode === 1) {
      const mark = btn('rc-mark', w('mark'), () => {
        const c = cam && ceilingAt(floorPlan(corners()).plan, cam.fwd, tall);
        if (!c) return tell(w('down'));
        high = c;
        buzz();
        go(2);
      });
      tools.replaceChildren(btn('rc-side', w('undo'), () => (aims.pop(), go(0))), mark, btn('rc-side', w('skip'), () => go(2)));
    } else {
      const done = btn('rc-mark', w('done'), () => finish('build'));
      done.disabled = !shots.length;
      tools.replaceChildren(btn('rc-side', w('undo'), () => ((shots.length = 0), go(1))), done, make('span', 'rc-side rc-pct', '0%'));
    }
  }
  function ready() {
    spots = lookPoints(surfaces(floorPlan(corners()), tall, high));
    seen = spots.map(() => false);
    shots.length = 0;
  }
  const share = () => seen.filter(Boolean).length / Math.max(1, seen.length);

  function snap(video) {
    // sensor calado há um tempinho é celular parado
    if (last && performance.now() - last.t > 200) calm = 0;
    if (shots.length >= SHOTS || calm > 28) return calm > 70 && tell(w('slow'));
    const k = LONG / Math.max(video.videoWidth, video.videoHeight);
    const [W, H] = [Math.round(video.videoWidth * k), Math.round(video.videoHeight * k)];
    const fresh = spots.flatMap((p, i) => (!seen[i] && sees(cam, p, W, H, 0.1) ? [i] : []));
    const inView = spots.filter((p) => sees(cam, p, W, H, 0.1)).length;
    if (fresh.length < Math.max(2, inView * 0.25)) return;
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(video, 0, 0, W, H);
    shots.push({ cam, w: W, h: H, data: g.getImageData(0, 0, W, H).data });
    for (const i of fresh) seen[i] = true;
    buzz();
    const pct = tools.querySelector('.rc-pct');
    if (pct) (pct.textContent = `${Math.round(share() * 100)}%`), pct.setAttribute('aria-label', `${pct.textContent} ${w('seen')}`);
    tools.querySelector('.rc-mark').disabled = false;
    if (share() > 0.985) finish('build');
  }

  function draw(video) {
    raf = requestAnimationFrame(() => draw(video));
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [W, H] = [Math.round(view.clientWidth * dpr), Math.round(view.clientHeight * dpr)];
    if (view.width !== W || view.height !== H) [view.width, view.height] = [W, H];
    const g = view.getContext('2d');
    const [vw, vh] = [video.videoWidth, video.videoHeight];
    if (!vw || !W) return;
    const k = Math.max(W / vw, H / vh);
    const [ox, oy] = [(W - vw * k) / 2, (H - vh * k) / 2];
    g.drawImage(video, ox, oy, vw * k, vh * k);
    if (!cam) return;
    const at = (p) => {
      const q = project(p, cam, vw, vh);
      return q && [ox + q[0] * k, oy + q[1] * k];
    };
    const line = (a, b, color, wide = 3) => {
      // quem passa por trás da câmera é cortado aos poucos
      const n = 16;
      g.strokeStyle = color;
      g.lineWidth = wide * dpr;
      g.beginPath();
      let pen = false;
      for (let i = 0; i <= n; i++) {
        const q = at(a.map((v, j) => v + ((b[j] - v) * i) / n));
        if (!q) pen = false;
        else if (pen) g.lineTo(...q);
        else g.moveTo(...q), (pen = true);
      }
      g.stroke();
    };
    const pts = corners();
    if (pts.length > 1) {
      const { plan } = floorPlan(pts);
      const loop = pts.length > 2 ? plan : pts;
      loop.forEach((a, i) => {
        const b = loop[(i + 1) % loop.length];
        if (loop.length < 3 && i) return;
        line([a[0], -tall, a[1]], [b[0], -tall, b[1]], colors[0]);
        if (mode > 0 && pts.length > 2) {
          line([a[0], -tall, a[1]], [a[0], high - tall, a[1]], colors[0], 2);
          if (mode === 2) line([a[0], high - tall, a[1]], [b[0], high - tall, b[1]], colors[0], 2);
        }
      });
    }
    for (const p of pts) {
      const q = at([p[0], -tall, p[1]]);
      if (!q) continue;
      g.fillStyle = colors[1];
      g.fillRect(q[0] - 7 * dpr, q[1] - 7 * dpr, 14 * dpr, 14 * dpr);
    }
    if (mode === 2) {
      // o que falta ver aparece em quadradinhos; o que já foi, some
      g.fillStyle = colors[2];
      spots.forEach((p, i) => {
        const q = !seen[i] && at(p);
        if (q) g.fillRect(q[0] - 3 * dpr, q[1] - 3 * dpr, 6 * dpr, 6 * dpr);
      });
      if (!busy) snap(video);
    } else {
      const [mx, my, r] = [W / 2, H / 2, 17 * dpr];
      const ok = mode === 0 ? floorHit(cam.fwd, tall) : ceilingAt(floorPlan(pts).plan, cam.fwd, tall);
      for (const [color, wide] of [['#0a0a0a', 6], [ok ? '#f1eec0' : colors[0], 3]]) {
        g.strokeStyle = color;
        g.lineWidth = wide * dpr;
        g.beginPath();
        g.moveTo(mx - r, my), g.lineTo(mx - 5 * dpr, my), g.moveTo(mx + 5 * dpr, my), g.lineTo(mx + r, my);
        g.moveTo(mx, my - r), g.lineTo(mx, my - 5 * dpr), g.moveTo(mx, my + 5 * dpr), g.lineTo(mx, my + r);
        g.stroke();
      }
    }
  }

  const before = document.activeElement;
  document.body.append(root);
  paint();
  x.focus({ preventScroll: true });
  window.addEventListener('deviceorientation', read);
  document.addEventListener('keydown', onKey, true);
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      throw fail('live_no', e);
    }
    const video = document.createElement('video');
    Object.assign(video, { muted: true, playsInline: true, srcObject: stream });
    await video.play();
    draw(video);
    // sem leitura nenhuma do sensor não dá pra medir: avisa em vez de travar
    const silent = new Promise((_, no) => setTimeout(() => !cam && no(fail('room_sensor')), 2500));
    silent.catch(() => {});
    if ((await Promise.race([over, silent])) !== 'build') return undefined;
    busy = true;
    tools.replaceChildren();
    how.textContent = w('building');
    const bar = make('i', 'rc-bar');
    tools.append(bar);
    stream.getTracks().forEach((t) => t.stop());
    cancelAnimationFrame(raf);
    const got = await buildRoom({ corners: corners(), tall, high, shots, name: new Date().toISOString().slice(0, 10), onStep: (p) => bar.style.setProperty('--p', p) });
    if (!got) throw fail('live_empty');
    for (const { image } of got.parts) {
      image.canvas = document.createElement('canvas');
      [image.canvas.width, image.canvas.height] = [image.w, image.h];
      image.canvas.getContext('2d').putImageData(new ImageData(image.data, image.w, image.h), 0, 0);
    }
    return got;
  } finally {
    clearTimeout(hint);
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    window.removeEventListener('deviceorientation', read);
    document.removeEventListener('keydown', onKey, true);
    root.remove();
    before?.focus?.({ preventScroll: true });
  }
}
