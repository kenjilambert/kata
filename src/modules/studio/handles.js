// A caixa com alças em cima da imagem: mover, escalar, esticar, girar e cortar
// sem ir ao painel. Aqui só tem a conta e o desenho da caixa; quem é o objeto
// (foto, texto, letra do cartaz) é assunto de quem chama.
//
// Um quadro (frame) = { cx, cy, w, h, rot }: o centro em fração da peça, a
// largura e a altura em alturas da peça, o giro em graus (relógio).

import { snapPull } from './grid.js';

const rad = (d) => (d * Math.PI) / 180;
/** Gira [x, y] no sentido do relógio, com y pra baixo. */
export const turn = ([x, y], deg) => {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [c * x - s * y, s * x + c * y];
};
/** O ponto (fração da peça) visto de dentro do quadro, em alturas da peça. */
export const toLocal = (f, [x, y], asp) => turn([(x - f.cx) * asp, y - f.cy], -f.rot);
export const inside = (f, p, asp) => {
  const [x, y] = toLocal(f, p, asp);
  return Math.abs(x) <= f.w / 2 && Math.abs(y) <= f.h / 2;
};

/** Encaixa o centro e as bordas no meio e nas bordas da peça. */
export function snapFrame(f, asp, near = 0.012, lines = null, page = true) {
  const square = Math.abs(f.rot % 90) < 0.01;
  const side = Math.abs(f.rot % 180) > 45;
  const hw = (side ? f.h : f.w) / 2 / asp;
  const hh = (side ? f.w : f.h) / 2;
  const go = (c, half, lim, more) => {
    const tries = page ? [[0.5 - c, 0.5]] : [];
    for (const e of more?.mid || []) tries.push([e - c, e]);
    if (square && page) for (const e of [0, 1]) tries.push([e - (c - half), e], [e - (c + half), e]);
    // na grade: o começo da caixa no começo de um módulo, o fim no fim
    if (square && more) for (const [k, s] of [[0, -1], [1, 1]]) for (const e of more[k]) tries.push([e - (c + s * half), e]);
    if (!tries.length) return [0, null];
    const best = tries.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a));
    return Math.abs(best[0]) < lim ? best : [0, null];
  };
  const [dx, gx] = go(f.cx, hw, near / asp, lines?.x);
  const [dy, gy] = go(f.cy, hh, near, lines?.y);
  return { frame: { ...f, cx: f.cx + dx, cy: f.cy + dy }, gx, gy };
}

/**
 * Puxar uma alça. hx, hy: -1, 0 ou 1 (qual canto ou lado). from e to: pontos em
 * fração da peça. keep: mantém a proporção. mid: escala pelo centro.
 */
export function pullFrame(f, hx, hy, from, to, asp, { keep = true, mid = false, an = null } = {}) {
  const a = toLocal(f, from, asp);
  const b = toLocal(f, to, asp);
  // com anchor point fora do meio, a caixa cresce em volta dele
  const [ax, ay] = (mid && an) || [0, 0];
  const arm = (h_, a_) => 1 / Math.max(0.12, 0.5 - a_ * h_);
  const k = mid ? 2 : 1;
  let w = f.w + hx * (b[0] - a[0]) * (mid ? arm(hx, ax) : 1);
  let h = f.h + hy * (b[1] - a[1]) * (mid ? arm(hy, ay) : 1);
  const least = 0.02;
  if (hx && hy && keep) {
    // anda pela diagonal: o quanto o mouse foi na direção do canto
    const d = [hx * f.w, hy * f.h];
    const s = Math.max(least / Math.min(f.w, f.h), 1 + (((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) * k) / (d[0] ** 2 + d[1] ** 2));
    w = f.w * s;
    h = f.h * s;
  }
  w = Math.max(least, w);
  h = Math.max(least, h);
  const move = turn(mid ? [-ax * (w - f.w), -ay * (h - f.h)] : [(hx * (w - f.w)) / 2, (hy * (h - f.h)) / 2], f.rot);
  return { ...f, w, h, cx: f.cx + move[0] / asp, cy: f.cy + move[1] };
}

/** O lugar do anchor point na folha. an: fração da caixa a partir do meio. */
export const anchorAt = (f, an, asp) => {
  const v = an ? turn([an[0] * f.w, an[1] * f.h], f.rot) : [0, 0];
  return [f.cx + v[0] / asp, f.cy + v[1]];
};
/** A caixa no meio da folha. how: 'fill' enche, 'fit' cabe inteira, 'mid' só centraliza. */
export function fitFrame(f, asp, how) {
  const [c, s] = [Math.abs(Math.cos(rad(f.rot))), Math.abs(Math.sin(rad(f.rot)))];
  let k = 1;
  if (how === 'fill') k = Math.max((asp * c + s) / f.w, (asp * s + c) / f.h);
  if (how === 'fit') k = Math.min(asp / (f.w * c + f.h * s), 1 / (f.w * s + f.h * c));
  return { ...f, w: f.w * k, h: f.h * k, cx: 0.5, cy: 0.5 };
}
/** Giro até o ponto, em volta do anchor point. Perto do reto encaixa; com step, de tanto em tanto. */
export function spinFrame(f, from, to, asp, step = false, an = null) {
  const [px, py] = anchorAt(f, an, asp);
  const ang = (p) => (Math.atan2(p[1] - py, (p[0] - px) * asp) * 180) / Math.PI;
  let r = f.rot + ang(to) - ang(from);
  r = ((((r + 180) % 360) + 360) % 360) - 180;
  const near = Math.round(r / 90) * 90;
  if (step) r = Math.round(r / (step === true ? 15 : step)) * (step === true ? 15 : step);
  else if (Math.abs(r - near) < 2.5) r = near;
  r = Math.round(r);
  if (!an) return { ...f, rot: r };
  const c = turn([(f.cx - px) * asp, f.cy - py], r - f.rot);
  return { ...f, rot: r, cx: px + c[0] / asp, cy: py + c[1] };
}

const HANDLES = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

/**
 * stage: onde a caixa mora; wrap: a peça. get() → { frame, name, sides, crop } ou null.
 * set(frame, how, start): how = 'scale' | 'side' | 'crop' | 'spin' | 'move'.
 */
export function createHandles({ stage, wrap, ratio, get, set, commit, keys, bar, grid, near = () => 0.014, spinStep = () => 15, keep = () => () => {}, setAnchor = () => {}, say = () => {} }) {
  const root = document.createElement('div');
  root.className = 'ph-box';
  root.hidden = true;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  line.setAttribute('class', 'ph-box-line');
  line.innerHTML = '<polygon class="is-under"/><polygon/><path class="ph-guide"/><path class="ph-more"/><g class="ph-pivot"><circle class="is-under" r="6"/><circle r="6"/><path class="is-under" d="M-11 0H-3M3 0H11M0 -11V-3M0 3V11"/><path d="M-11 0H-3M3 0H11M0 -11V-3M0 3V11"/></g>';
  const [under, over, guide, rest, pivot] = line.children;
  const body = document.createElement('div');
  body.className = 'ph-box-body';
  body.tabIndex = 0;
  body.setAttribute('role', 'group');
  const dots = HANDLES.map(([hx, hy]) => {
    const b = document.createElement('i');
    b.className = 'ph-dot' + (hx && hy ? '' : ' is-side');
    b.addEventListener('pointerdown', (e) => grab(e, b, (f, p, q, ev) => {
      const crop = get()?.crop;
      const an = !crop && get()?.an;
      const how = { keep: !crop && !ev.shiftKey && !!(hx && hy), mid: ev.altKey, near: near(), an };
      const s = snapPull(pullFrame(f, hx, hy, p, q, ratio(), how), hx, hy, ev.altKey && an ? null : grid?.(), how);
      guides = [s.gx, s.gy];
      set(s.frame, crop ? 'crop' : hx && hy && !ev.shiftKey ? 'scale' : 'side');
    }));
    return b;
  });
  const spin = document.createElement('i');
  spin.className = 'ph-dot is-spin';
  spin.addEventListener('pointerdown', (e) => grab(e, spin, (f, p, q, ev) => set(spinFrame(f, p, q, ratio(), ev.shiftKey && spinStep(), get()?.an), 'spin')));
  spin.dataset.cur = 'turn';
  // do lado de fora de cada canto o mouse vira giro
  const turns = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(() => {
    const b = document.createElement('i');
    b.className = 'ph-turn';
    b.dataset.cur = 'turn';
    b.addEventListener('pointerdown', (e) => grab(e, b, (f, p, q, ev) => set(spinFrame(f, p, q, ratio(), ev.shiftKey && spinStep(), get()?.an), 'spin')));
    return b;
  });
  // o anchor point: o giro e o Alt+puxar acontecem em volta dele
  const anchor = document.createElement('i');
  anchor.className = 'ph-dot ph-anchor';
  anchor.dataset.cur = 'move';
  anchor.addEventListener('pointerdown', (e) => grab(e, anchor, (f, p, q, ev) => {
    const v = toLocal(f, q, ratio());
    let a = [v[0] / f.w, v[1] / f.h];
    // gruda no meio, nos cantos e nas beiradas
    if (!ev.altKey) a = a.map((x, i) => [-0.5, 0, 0.5].find((s) => Math.abs(s - x) * (i ? f.h : f.w) < near()) ?? x);
    a = a.map((x) => Math.round(Math.min(2, Math.max(-2, x)) * 1000) / 1000);
    setAnchor(a[0] || a[1] ? a : null);
  }));
  anchor.addEventListener('dblclick', () => (setAnchor(null), commit()));
  root.append(line, body, ...turns, anchor, ...dots, spin, bar);
  stage.appendChild(root);

  const at = (e) => {
    const r = wrap.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  function grab(e, el, go) {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const start = get()?.frame;
    if (!start) return;
    const p = at(e);
    const back = keep();
    let moved = false;
    el.setPointerCapture(e.pointerId);
    root.classList.add('is-busy');
    const move = (ev) => {
      // clicar sem arrastar não mexe em nada
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 2) return;
      moved = true;
      go(start, p, at(ev), ev);
      paint();
      say(ev);
    };
    const esc = (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      moved = false;
      back();
      end();
      el.releasePointerCapture?.(e.pointerId);
    };
    window.addEventListener('keydown', esc, true);
    const end = () => {
      window.removeEventListener('keydown', esc, true);
      say(null);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', end);
      root.classList.remove('is-busy');
      guides = [null, null];
      paint();
      if (moved) commit();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', end);
  }
  body.addEventListener('keydown', (e) => keys(e));
  const onAlt = (e) => {
    const on = e.type === 'keydown' && e.key === 'Alt' ? true : e.type === 'blur' || e.key === 'Alt' ? false : null;
    if (on === null || on === root.classList.contains('is-alt')) return;
    root.classList.toggle('is-alt', on);
    paint();
  };
  for (const n of ['keydown', 'keyup', 'blur']) window.addEventListener(n, onAlt);

  const keepBar = () => bar.parentElement !== root && root.append(bar);
  let guides = [null, null];
  function paint() {
    const o = wrap.isConnected ? get() : null;
    root.hidden = !o;
    if (!o) return;
    const { frame: f } = o;
    const s = stage.getBoundingClientRect();
    const r = wrap.getBoundingClientRect();
    const [X, Y] = [r.left - s.left - stage.clientLeft, r.top - s.top - stage.clientTop];
    // as outras escolhidas: só o contorno
    rest.setAttribute('d', (o.more || []).map((g) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y], i) => {
      const v = turn([(x * g.w) / 2, (y * g.h) / 2], g.rot);
      return `${i ? 'L' : 'M'}${(X + g.cx * r.width + v[0] * r.height).toFixed(1)} ${(Y + g.cy * r.height + v[1] * r.height).toFixed(1)}`;
    }).join('') + 'Z').join(''));
    const px = ([x, y]) => {
      const v = turn([x, y], f.rot);
      return [X + f.cx * r.width + v[0] * r.height, Y + f.cy * r.height + v[1] * r.height];
    };
    // a foto pode ser maior que a tela: a alça para na borda e continua servindo
    const m = 12;
    // no celular a folha de ajustes sobe por cima: a alça para na beira dela
    const sheet = stage.closest('.is-phone')?.querySelector('.mo-controls')?.getBoundingClientRect();
    const low = sheet?.height && sheet.top > s.top + 60 ? Math.min(s.height, sheet.top - s.top) : s.height;
    const hold = ([x, y]) => [Math.min(s.width - m, Math.max(m, x)), Math.min(low - (low < s.height ? 18 : m), Math.max(m, y))];
    const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => px([(x * f.w) / 2, (y * f.h) / 2]));
    const pts = corner.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
    under.setAttribute('points', pts);
    over.setAttribute('points', pts);
    guide.setAttribute('d', (guides[0] == null ? '' : `M${X + guides[0] * r.width} ${Y}v${r.height}`) + (guides[1] == null ? '' : `M${X} ${Y + guides[1] * r.height}h${r.width}`));
    HANDLES.forEach(([hx, hy], i) => {
      const [x, y] = hold(px([(hx * f.w) / 2, (hy * f.h) / 2]));
      dots[i].style.transform = `translate(${x}px, ${y}px)`;
      dots[i].hidden = !(hx && hy) && !o.sides;
      dots[i].dataset.cur = 'size';
      dots[i].dataset.deg = Math.round((Math.atan2(hy, hx) * 180) / Math.PI + f.rot);
    });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([hx, hy], i) => {
      const o_ = turn([hx * 15, hy * 15], f.rot);
      turns[i].style.transform = `translate(${corner[i][0] + o_[0]}px, ${corner[i][1] + o_[1]}px)`;
      turns[i].dataset.deg = Math.round((Math.atan2(hy, hx) * 180) / Math.PI + 90 + f.rot);
      turns[i].hidden = !!o.crop || !o.sides;
    });
    spin.dataset.deg = Math.round(180 + f.rot);
    // no meio, a mira não segura o arrasto: ali quem anda é a peça. Alt, ou a mira já fora do meio, pega ela
    anchor.style.pointerEvents = o.an || root.classList.contains('is-alt') ? '' : 'none';
    const pv = anchorAt(f, o.an, ratio());
    const [ox, oy] = [X + pv[0] * r.width, Y + pv[1] * r.height];
    pivot.setAttribute('transform', `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`);
    pivot.style.display = o.crop || !o.sides ? 'none' : '';
    anchor.style.transform = `translate(${ox}px, ${oy}px)`;
    anchor.hidden = !!o.crop || !o.sides;
    const foot = px([0, f.h / 2]);
    const out = turn([0, 30], f.rot);
    let sp = hold([foot[0] + out[0], foot[1] + out[1]]);
    const near = hold(foot);
    // sem espaço pra fora: a alça de girar vem pra dentro
    if (Math.hypot(sp[0] - near[0], sp[1] - near[1]) < 24) sp = hold([near[0] - out[0], near[1] - out[1]]);

    spin.style.transform = `translate(${sp[0]}px, ${sp[1]}px)`;
    const xs = corner.map((p) => p[0]);
    const ys = corner.map((p) => p[1]);
    const bw = bar.offsetWidth;
    const left = window.innerWidth > 768 ? 60 : 6; // as ferramentas ficam desse lado
    // com os Nós ao lado, a barra para antes deles
    const nd = root.parentElement.querySelector(':scope > .ph-nodes');
    const room = nd && root.parentElement.classList.contains('nd-side') ? nd.getBoundingClientRect().left - s.left : s.width;
    const mid = Math.max(bw / 2 + 6, Math.min(Math.max(bw / 2 + left, room - bw / 2 - 6), (Math.min(...xs) + Math.max(...xs)) / 2));
    const top = Math.max(root.parentElement.classList.contains('has-ruler') ? 28 : 6, Math.min(s.height - bar.offsetHeight - 2, Math.min(...ys) - bar.offsetHeight - 26));
    bar.style.transform = `translate(${mid - bw / 2}px, ${top}px)`;
    body.setAttribute('aria-label', o.name);
    root.classList.toggle('is-crop', !!o.crop);
    // caixa baixa ou estreita no dedo: as alças do meio cobririam a peça toda
    root.classList.toggle('is-small', Math.min(f.w, f.h) * r.height < 96);
  }
  return {
    paint,
    keepBar,
    focus: () => body.focus({ preventScroll: true }),
    guide(x = null, y = null) {
      guides = [x, y];
      paint();
    },
    destroy() {
      for (const n of ['keydown', 'keyup', 'blur']) window.removeEventListener(n, onAlt);
      root.remove();
    },
  };
}
/** O controle debaixo do dedo, ou null. Com mouse é sempre null: quem arrasta é o quadro. */
export const underFinger = (e, sel) => (e.pointerType === 'touch' && e.target?.closest?.(sel)) || null;
