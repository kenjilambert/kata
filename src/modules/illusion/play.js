// Jogar o labirinto: a pessoa leva a peça da entrada à saída com as setas (ou
// WASD) ou arrastando. O rastro, a peça e a saída são desenhados numa camada
// por cima da imagem: nada disso entra no PNG, no vídeo ou na Galeria.
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
const BUSY = 'input, textarea, select, [contenteditable], [role=slider], [role=radio], [role=tab], [role=option], [role=menu], dialog, .mode-panel';

// ---- a parte sem tela (dá pra testar) ----
export function createWalk(m) {
  const walk = { at: m.start, trail: [m.start], steps: 0, done: false };
  const doors = (c) => m.grid[c].edges.filter((e) => e.to >= 0 && (m.open[c] >> e.slot) & 1);
  function go(to) {
    if (walk.done) return false;
    // voltar uma casa apaga o rastro dela
    if (walk.trail.at(-2) === to) walk.trail.pop();
    else walk.trail.push(to);
    walk.at = to;
    walk.steps++;
    walk.done = to === m.end;
    return true;
  }
  // uma tecla: a passagem aberta que mais aponta pra lá, e segue o corredor até
  // ter escolha (curva não é escolha)
  function push([dx, dy], run = true) {
    let from = walk.at;
    let best = null;
    let bd = 0.45;
    for (const e of doors(from)) {
      const [a, b] = [m.grid[from].c, m.grid[e.to].c];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const dot = ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) / d;
      if (dot > bd) (bd = dot), (best = e.to);
    }
    if (best == null) return 0;
    let n = 0;
    while (best != null && go(best)) {
      n++;
      const next = doors(best).filter((e) => e.to !== from);
      from = best;
      best = run && next.length === 1 ? next[0].to : null;
    }
    return n;
  }
  // arrastar: anda até a casa debaixo do dedo, se ela estiver perto por dentro
  function reach(cell, far = 7) {
    if (cell === walk.at || walk.done) return 0;
    const prev = new Map([[walk.at, -1]]);
    let edge = [walk.at];
    for (let k = 0; k < far && edge.length && !prev.has(cell); k++) {
      const nx = [];
      for (const c of edge) for (const e of doors(c)) if (!prev.has(e.to)) prev.set(e.to, c), nx.push(e.to);
      edge = nx;
    }
    if (!prev.has(cell)) return 0;
    const way = [];
    for (let c = cell; c !== walk.at; c = prev.get(c)) way.unshift(c);
    let n = 0;
    for (const c of way) if (go(c)) n++;
    return n;
  }
  const nearest = (x, y) => {
    let b = -1;
    let bd = Infinity;
    m.grid.forEach(({ c }, i) => {
      const d = (c[0] - x) ** 2 + (c[1] - y) ** 2;
      if (d < bd) (bd = d), (b = i);
    });
    return b;
  };
  return Object.assign(walk, { push, reach, nearest });
}

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`;

/**
 * @param {object} o
 * @param {HTMLElement} o.host        onde a camada entra (em volta do canvas)
 * @param {HTMLCanvasElement} o.canvas
 * @param {() => object} o.maze       { m, unit: [ux, uy], colors: { trail, piece, goal } }
 * @param {(k: string) => string} o.tl
 * @param {() => void} o.onWin
 * @param {() => void} o.onQuit
 */
export function createMazePlay({ host, canvas, maze, tl, onWin, onQuit }) {
  const layer = document.createElement('canvas');
  layer.className = 'il-play';
  layer.setAttribute('aria-hidden', 'true');
  const chip = document.createElement('div');
  chip.className = 'ob-timer il-play-chip';
  chip.setAttribute('role', 'status');
  host.append(layer, chip);
  const x = layer.getContext('2d');
  let now = null; // o labirinto da vez
  let walk = null;
  let t0 = 0;
  let ms = 0;
  let tick = 0;

  // casa do labirinto → pixel da camada
  const px = (p) => {
    const [ux, uy] = now.unit;
    const [ox, oy] = now.m.shape === 'square' ? [now.m.size[0] / 2, now.m.size[1] / 2] : [0, 0];
    const s = Math.min(layer.width, layer.height) / 2;
    return [layer.width / 2 + (p[0] - ox) * ux * s, layer.height / 2 - (p[1] - oy) * uy * s];
  };
  function toCell(e) {
    const r = canvas.getBoundingClientRect();
    const s = Math.min(r.width, r.height) / 2;
    const [ux, uy] = now.unit;
    const [ox, oy] = now.m.shape === 'square' ? [now.m.size[0] / 2, now.m.size[1] / 2] : [0, 0];
    return walk.nearest((e.clientX - r.left - r.width / 2) / s / ux + ox, -(e.clientY - r.top - r.height / 2) / s / uy + oy);
  }
  function draw() {
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    const k = Math.min(2, window.devicePixelRatio || 1);
    layer.style.cssText = `left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;width:${w}px;height:${h}px`;
    layer.width = Math.round(w * k);
    layer.height = Math.round(h * k);
    const one = (Math.min(now.unit[0], now.unit[1]) * Math.min(layer.width, layer.height)) / 2;
    const { trail, piece, goal } = now.colors;
    x.lineJoin = x.lineCap = 'round';
    x.strokeStyle = trail;
    x.lineWidth = one * 0.3;
    x.beginPath();
    const { grid } = now.m;
    const line = (p) => x.lineTo(...px(p));
    line(grid[walk.trail[0]].edges.find((e) => e.slot === now.m.doorIn).mid);
    walk.trail.forEach((c, i) => {
      line(grid[c].c);
      // passa pelo meio da passagem: nas curvas do redondo a reta cortaria a parede
      const next = grid[c].edges.find((e) => e.to === walk.trail[i + 1] && (now.m.open[c] >> e.slot) & 1);
      if (next) line(next.mid);
    });
    const last = grid[now.m.end];
    const out = last.edges.find((e) => e.slot === now.m.doorOut).mid;
    if (walk.done) line(out);
    x.stroke();
    // saída: um quarto de círculo virado pro caminho; peça: um círculo
    const [gx, gy] = px(last.c);
    const R = one * 0.36;
    if (!walk.done) {
      x.fillStyle = goal;
      x.beginPath();
      x.moveTo(gx - R, gy + R);
      x.arc(gx - R, gy + R, R * 2, -Math.PI / 2, 0);
      x.closePath();
      x.fill();
    }
    const [ax, ay] = px(walk.done ? out : grid[walk.at].c);
    x.fillStyle = piece;
    x.beginPath();
    x.arc(ax, ay, R, 0, 7);
    x.fill();
    x.fillStyle = trail;
    x.beginPath();
    x.arc(ax, ay, R * 0.45, 0, 7);
    x.fill();
  }
  function paintChip() {
    if (t0 && !walk.done) ms = performance.now() - t0;
    const parts = [
      ...(walk.done ? [['ob-timer-done', tl('playDone')]] : []),
      ['ob-timer-clock', clock(ms)],
      ['ob-timer-turns', `${walk.steps} ${tl(walk.steps === 1 ? 'playStep' : 'playSteps')}`],
    ];
    chip.classList.toggle('is-done', walk.done);
    chip.replaceChildren(
      ...parts.map(([c, text]) => {
        const s = document.createElement('span');
        s.className = c;
        s.textContent = text;
        return s;
      })
    );
  }
  function moved(n) {
    if (!n) return;
    if (!t0) {
      t0 = performance.now();
      tick = setInterval(paintChip, 100);
    }
    if (walk.done) {
      ms = performance.now() - t0;
      clearInterval(tick);
      onWin();
    }
    draw();
    paintChip();
  }
  function restart() {
    clearInterval(tick);
    t0 = ms = 0;
    walk = createWalk(now.m);
    draw();
    paintChip();
  }
  // o labirinto, o tamanho ou as cores mudaram
  function sync() {
    const was = now?.m;
    now = maze();
    if (now.m !== was) restart();
    else draw();
  }
  // depois de um clique o navegador já trata a seta como teclado; aqui vale o último gesto
  let tabbed = false;
  const onPoint = () => (tabbed = false);
  function onKey(e) {
    if (e.key === 'Tab') tabbed = true;
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || document.querySelector('dialog[open], .mode-panel:not([hidden])')) return;
    // quem clicou no painel com o mouse continua jogando; quem chegou nele pelo teclado usa as setas ali
    const at = e.target?.closest?.(BUSY);
    if (at && (/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName) || at.isContentEditable || (e.key !== 'Escape' && tabbed))) return;
    if (e.key === 'Escape' && !document.fullscreenElement) return onQuit();
    const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!dir) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // S guarda na Galeria fora do jogo
    moved(walk.push(dir));
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', onPoint, true);
  sync();
  return {
    sync,
    restart,
    drag: (e) => moved(walk.reach(toCell(e))),
    state: () => ({ done: walk.done, steps: walk.steps, at: walk.at, end: now.m.end }),
    stop() {
      clearInterval(tick);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPoint, true);
      layer.remove();
      chip.remove();
    },
  };
}
