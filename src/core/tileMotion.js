// Azulejo e Mosaico em movimento. Os dois desenham em SVG; aqui cada peça é
// recortada desse desenho e animada num canvas por cima dele. Uma volta sempre
// termina como começou: o vídeo e o GIF fecham em loop.
import { elasticCuts, elasticMap } from './elastic.js';
export const MOVES = ['turn', 'flip', 'swap', 'pulse', 'slide', 'build', 'elastic'];
export const ORDERS = ['diag', 'center', 'rows', 'random', 'together'];
// quantos passos cada movimento dá até voltar ao começo
const STEPS = { turn: 4, flip: 2, swap: 2, pulse: 1, slide: 2, build: 1, elastic: 1 };

// laps: voltas por passo; spread: espera entre as peças; snap: arrancada;
// bounce: passa do ponto e volta; grow: cresce (ou encolhe) no caminho; mess: bagunça a fila
export const FEEL = { laps: 1, spread: 0.5, snap: 0.5, bounce: 0, grow: 0, mess: 0, alternate: false, reverse: false };
export const motionState = { on: false, move: 'turn', order: 'diag', seconds: 6, amount: 1, ...FEEL };
// até onde cada ajuste vai (a tela e o link usam os mesmos)
export const REACH = { laps: [1, 6], spread: [0, 1], snap: [0, 1], bounce: [0, 2], grow: [-0.9, 2], mess: [0, 1] };

const clamp = (v) => Math.max(0, Math.min(1, v));
const easeBy = (t, n) => (t < 0.5 ? (2 * t) ** n / 2 : 1 - (2 - 2 * t) ** n / 2);
const back = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
// sorteio fixo por peça: a mesma peça sempre cai no mesmo lugar da fila
export const chance = (i, salt) => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

// grid elástico: cada ordem é um jeito de a grade respirar
const STRETCH = { diag: 'wave', center: 'focus', rows: 'steps', random: 'breathe', together: 'breathe' };
function stretchOf(p, o, W, H, band) {
  const line = (side, turn) => {
    const n = Math.max(1, Math.round(side / band));
    const map = elasticMap(elasticCuts(n, o.reverse ? 1 - p : p, { force: 1.5 * o.amount, move: STRETCH[o.order], seed: o.order === 'together' ? 2 : 5 + turn }));
    return (v) => map(v / side) * side;
  };
  return [line(W, 0), line(H, 31)];
}

function stretched(c, [px, py]) {
  const [x0, x1, y0, y1] = [px(c.x), px(c.x + c.s), py(c.y), py(c.y + c.s)];
  return { a: 0, sx: (x1 - x0) / c.s, sy: (y1 - y0) / c.s, dx: (x0 + x1 - c.s) / 2 - c.x, dy: (y0 + y1 - c.s) / 2 - c.y };
}

// a vez de cada peça na onda, 0..1
export function turnOf(cell, i, order, W, H) {
  const x = (cell.x + cell.s / 2) / W;
  const y = (cell.y + cell.s / 2) / H;
  if (order === 'center') return clamp(Math.hypot(x - 0.5, y - 0.5) / 0.7072);
  if (order === 'rows') return y;
  if (order === 'random') return chance(i, 3);
  if (order === 'together') return 0;
  return (x + y) / 2;
}

/** Onde a peça está em `p` (0..1 da volta): deslocamento, giro e escala. */
export function poseOf(cell, i, p, opts, W, H) {
  const o = { ...FEEL, ...opts };
  if (o.move === 'elastic') return stretched(cell, stretchOf(p, o, W, H, cell.band || cell.s));
  // 0: velocidade constante; 0,5: suave; 1: parado, estalo, parado
  const n0 = o.snap <= 0.5 ? 1 + 4 * o.snap : 3 + 14 * (o.snap - 0.5);
  const ease = (t) => {
    const e = easeBy(t, n0);
    return o.bounce ? e + o.bounce * 0.9 * e * e * Math.sin(Math.PI * e) : e;
  };
  const queue = (d, id) => {
    const m = o.mess ? d + (chance(id, 21) - d) * o.mess : d;
    return o.reverse ? 1 - m : m;
  };
  const swell = (u) => (o.grow ? Math.max(0.02, 1 + o.grow * Math.sin(Math.PI * clamp(u))) : 1);
  const rest = { dx: 0, dy: 0, a: 0, sx: 1, sy: 1 };
  if (o.move === 'slide') {
    // faixas inteiras: primeiro as linhas, depois as colunas
    const step = p < 0.5 ? 0 : 1;
    const band = Math.floor(((step ? cell.x : cell.y) + cell.s / 2) / cell.band);
    if (chance(band, 11 + step) >= o.amount) return rest;
    const n = Math.max(1, Math.round((step ? W : H) / cell.band) - 1);
    const d = o.order === 'together' ? 0 : queue(o.order === 'random' ? chance(band, 5) : o.order === 'center' ? Math.abs((band / n) * 2 - 1) : band / n, band);
    const wait = 0.8 * o.spread;
    const raw = clamp((p * 2 - step - d * wait) / (0.9 - wait));
    const u = (raw >= 1 ? 0 : (ease(raw) * o.laps) % 1) * (band % 2 ? -1 : 1);
    const s = swell(raw);
    return step ? { ...rest, dy: u * H, sx: s, sy: s } : { ...rest, dx: u * W, sx: s, sy: s };
  }
  if (chance(i, 1) >= o.amount) return rest;
  const d = o.order === 'together' ? 0 : queue(turnOf(cell, i, o.order, W, H), i);
  if (o.move === 'build') {
    // o teto de cada um cai no fim do slider, sem trecho parado
    const inn = d * (o.spread <= 0.6 ? 0.6 * o.spread : 0.36 + 0.2 * (o.spread - 0.6));
    const out = d * (o.spread <= 0.4 ? 0.36 * o.spread : 0.144 + 0.0933 * (o.spread - 0.4));
    const k = p < 0.6 ? back(clamp((p - inn) / 0.16)) : 1 - ease(clamp((p - 0.66 - out) / 0.14));
    const s = Math.max(0, p < 0.6 && p <= inn ? 0 : k);
    return { ...rest, sx: s, sy: s };
  }
  const steps = STEPS[o.move];
  const step = Math.min(steps - 1, Math.floor(p * steps));
  const len = o.order === 'together' ? 0.6 : o.spread <= 0.8 ? 0.9 - 0.96 * o.spread : 0.132 - 0.36 * (o.spread - 0.8);
  const raw = clamp((p * steps - step - d * (0.9 - len)) / len);
  const u = ease(raw);
  const g = swell(raw);
  const side = o.alternate && chance(i, 31) < 0.5 ? -1 : 1;
  if (o.move === 'turn') return { ...rest, a: (step + u) * (Math.PI / 2) * o.laps * side, sx: g, sy: g };
  if (o.move === 'flip') return { ...rest, [o.alternate && side < 0 ? 'sy' : 'sx']: Math.cos(Math.PI * (step + u) * o.laps) * g, [o.alternate && side < 0 ? 'sx' : 'sy']: g };
  if (o.move === 'pulse') {
    const s = 0.5 + 0.5 * Math.cos(2 * Math.PI * u * o.laps);
    return { ...rest, sx: s, sy: s };
  }
  const to = cell.pair; // swap
  if (!to) return rest;
  const k = step ? 1 - u : u;
  const s = (1 - 0.3 * Math.sin(Math.PI * raw)) * g;
  return { ...rest, dx: (to.x - cell.x) * k, dy: (to.y - cell.y) * k, sx: s, sy: s };
}

// cada peça troca com outra do mesmo tamanho, sorteada
export function pairUp(cells) {
  const bySize = new Map();
  cells.forEach((c, i) => {
    c.pair = null;
    const k = Math.round(c.s);
    if (!bySize.has(k)) bySize.set(k, []);
    bySize.get(k).push([chance(i, 9), c]);
  });
  for (const list of bySize.values()) {
    list.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i + 1 < list.length; i += 2) {
      list[i][1].pair = list[i + 1][1];
      list[i + 1][1].pair = list[i][1];
    }
  }
}

const matrixOf = (el, root) => {
  let m = new DOMMatrix();
  for (let n = el; n && n !== root; n = n.parentNode) {
    const own = n.transform?.baseVal?.consolidate()?.matrix;
    if (own) m = new DOMMatrix([own.a, own.b, own.c, own.d, own.e, own.f]).multiply(m);
  }
  return m;
};

const inside = (x, y, r, W, H) => x > -r && x < W + r && y > -r && y < H + r;
const bend = (g, m) => g.transform(m.a, m.b, m.c, m.d, m.e, m.f);

// cada peça é recortada sozinha: um fio da própria cor em volta fecha a fresta
// que a borda suave de duas vizinhas deixava
function snug(svg, k) {
  for (const el of svg.querySelectorAll('.cell :is(path, rect, circle, ellipse, polygon)')) {
    const fill = el.getAttribute('fill') || el.closest('[fill]')?.getAttribute('fill');
    if (!fill || fill === 'none' || (el.getAttribute('stroke') || 'none') !== 'none' || el.closest('mask, clipPath')) continue;
    el.setAttribute('stroke', fill);
    el.setAttribute('stroke-width', '0.8');
    el.setAttribute('vector-effect', 'non-scaling-stroke');
  }
  // o recorte do azulejo cede o mesmo tanto
  for (const r of svg.querySelectorAll('clipPath[id^="mosaic-tile-clip"]:not([id$="-all"]) > rect')) {
    const e = 0.5 / k;
    const [w, h] = ['width', 'height'].map((q) => Number(r.getAttribute(q)));
    const [x0, y0] = ['x', 'y'].map((q) => Number(r.getAttribute(q)) || 0);
    for (const [q, v] of [['x', x0 - e], ['y', y0 - e], ['width', w + 2 * e], ['height', h + 2 * e]]) r.setAttribute(q, v);
  }
}

async function raster(svg, W, H) {
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    c.getContext('2d').drawImage(img, 0, 0, W, H);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * @param {object} o
 * @param {(ratio: number) => [number, number]} o.size  tamanho do canvas
 * @param {() => string|null} [o.backdrop]  cor atrás quando a peça não tem fundo
 */
export function createTileMotion({ size, backdrop, after }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'tile-motion';
  const ctx = canvas.getContext('2d');
  let art = null; // { base, atlas: 4 folhas, cells, W, H }
  let raf = 0;
  let t0 = performance.now();
  let token = 0;
  let want = '';
  let job = null;

  async function build(text) {
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    const vb = svg.viewBox.baseVal;
    const [W, H] = size(vb.width / vb.height);
    const k = W / vb.width;
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('preserveAspectRatio', 'none');
    snug(svg, k);
    const cells = [];
    const groups = [0, 1, 2, 3].map(() => new Set());
    // sem emenda: as repetições da beira saem daqui e voltam no desenho
    const again = svg.querySelectorAll('.again');
    again.forEach((el) => el.remove());
    for (const el of svg.querySelectorAll('.cell')) {
      const s = Number(el.dataset.s) || 0;
      if (!s) continue;
      const m = matrixOf(el, svg);
      const a = m.transformPoint({ x: 0, y: 0 });
      const b = m.transformPoint({ x: s, y: s });
      const side = Math.abs(b.x - a.x) * k;
      const x = Math.min(a.x, b.x) * k;
      const y = Math.min(a.y, b.y) * k;
      // vizinhas nunca dividem a mesma folha: senão a borda de uma vinha
      // grudada na outra quando ela gira
      const sheet = (Math.round(x / side) & 1) + 2 * (Math.round(y / side) & 1);
      groups[sheet].add(cells.length);
      el.dataset.i = cells.length;
      // peça solta: recorta inteira, no lugar, e só depois sai girada
      const free = el.querySelector(':scope > .loose');
      let loose = null;
      if (free) {
        const own = free.transform.baseVal.consolidate().matrix;
        const M = new DOMMatrix([k, 0, 0, k, 0, 0]).multiply(m);
        loose = M.multiply(new DOMMatrix([own.a, own.b, own.c, own.d, own.e, own.f])).multiply(M.inverse());
        free.removeAttribute('transform');
      }
      // o ponto mais longe que ela alcança, a partir do meio da casa
      let far = 0;
      if (loose) {
        const [mx, my] = [x + side / 2, y + side / 2];
        const at = loose.transformPoint({ x: mx, y: my });
        far = 0.71 * side * Math.max(Math.hypot(loose.a, loose.b), Math.hypot(loose.c, loose.d)) + Math.hypot(at.x - mx, at.y - my);
      }
      cells.push({ x, y, s: side, sheet, loose, far, lip: Math.min(side / 2 - 2, ((Number(el.dataset.line) || 0) * side) / s / 2) });
    }
    const band = cells.reduce((v, c) => Math.max(v, c.s), 1);
    for (const c of cells) c.band = band;
    pairUp(cells);
    const bare = svg.cloneNode(true);
    bare.querySelectorAll('.cell').forEach((el) => el.remove());
    // fundo e cor de trás ficam parados: na folha das peças, sairiam girando juntos
    svg.querySelectorAll('#background, svg > rect, .under').forEach((el) => el.remove());
    // esticada a peça cresce muito: a folha dela nasce maior pra borda não embaçar
    const fine = motionState.move === 'elastic' ? Math.max(1, Math.min(2.5, Math.sqrt(7e6 / (W * H)))) : 1;
    const sheets = groups.map((ids) => {
      if (!ids.size) return null;
      const one = svg.cloneNode(true);
      one.querySelectorAll('.cell').forEach((el) => !ids.has(Number(el.dataset.i ?? -1)) && el.remove());
      return raster(one, Math.round(W * fine), Math.round(H * fine));
    });
    const [base, ...atlas] = await Promise.all([raster(bare, W, H), ...sheets]);
    return { base, atlas, cells, W, H, fine, wrap: again.length > 0 };
  }

  // o desenho muda a cada passo de um slider: só o último pedido é montado
  function update(text) {
    want = text;
    if (job) return job;
    job = (async () => {
      const mine = token;
      let done = '';
      while (want !== done && mine === token) {
        done = want;
        try {
          const next = await build(done);
          if (mine !== token) return;
          art = next;
          if (canvas.width !== art.W) canvas.width = art.W;
          if (canvas.height !== art.H) canvas.height = art.H;
          draw(now());
        } catch (err) {
          console.error(err);
        }
      }
    })().finally(() => (job = null));
    return job;
  }

  const now = () => (((performance.now() - t0) / 1000 / motionState.seconds) % 1 + 1) % 1;

  function draw(p, g = ctx, w = canvas.width, h = canvas.height) {
    if (!art) return;
    const { base, atlas, cells, W, H, fine: z, wrap } = art;
    g.setTransform(w / W, 0, 0, h / H, 0, 0);
    g.clearRect(0, 0, W, H);
    const bg = backdrop?.();
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    }
    g.drawImage(base, 0, 0);
    const lines = motionState.move === 'elastic' && cells.length ? stretchOf(p, motionState, W, H, cells[0].band) : null;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      // 1 px de folga: a borda suave da peça vem inteira
      const x = Math.floor(c.x - c.lip) - 1;
      const y = Math.floor(c.y - c.lip) - 1;
      const sw = Math.ceil(c.x + c.s + c.lip) + 1 - x;
      const sh = Math.ceil(c.y + c.s + c.lip) + 1 - y;
      const pic = atlas[c.sheet];
      if (sw < 1 || sh < 1) continue;
      const q = lines ? stretched(c, lines) : poseOf(c, i, p, motionState, W, H);
      if (Math.abs(q.sx) < 0.004 || Math.abs(q.sy) < 0.004) continue;
      const mx = c.x + c.s / 2;
      const my = c.y + c.s / 2;
      if (motionState.move === 'slide') {
        const dx = Math.round(q.dx);
        const dy = Math.round(q.dy);
        const put = (tx, ty) => {
          if (!c.loose) return g.drawImage(pic, x * z, y * z, sw * z, sh * z, x + tx, y + ty, sw, sh);
          g.save();
          g.translate(tx, ty);
          bend(g, c.loose);
          g.drawImage(pic, x * z, y * z, sw * z, sh * z, x, y, sw, sh);
          g.restore();
        };
        if (wrap) {
          for (const tx of [0, -W, W]) for (const ty of [0, -H, H]) if (inside(mx + dx + tx, my + dy + ty, c.far, W, H)) put(dx + tx, dy + ty);
          continue;
        }
        put(dx, dy);
        // o que sai por um lado volta pelo outro
        if (dx) put(dx - Math.sign(dx) * W, 0);
        if (dy) put(0, dy - Math.sign(dy) * H);
        continue;
      }
      if (!c.loose && !q.a && q.sx === 1 && q.sy === 1 && !q.dx && !q.dy) {
        g.drawImage(pic, x * z, y * z, sw * z, sh * z, x, y, sw, sh);
        continue;
      }
      const reach = c.far * Math.max(Math.abs(q.sx), Math.abs(q.sy));
      for (const tx of wrap ? [0, -W, W] : [0])
        for (const ty of wrap ? [0, -H, H] : [0]) {
          if ((tx || ty) && !inside(mx + q.dx + tx, my + q.dy + ty, reach, W, H)) continue;
          g.save();
          g.translate(mx + q.dx + tx, my + q.dy + ty);
          if (q.a) g.rotate(q.a);
          g.scale(q.sx, q.sy);
          if (c.loose) {
            g.translate(-mx, -my);
            bend(g, c.loose);
            g.drawImage(pic, x * z, y * z, sw * z, sh * z, x, y, sw, sh);
          } else g.drawImage(pic, x * z, y * z, sw * z, sh * z, x - mx, y - my, sw, sh);
          g.restore();
        }
    }
    if (g === ctx) after?.(canvas, p);
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (canvas.offsetParent) draw(now());
  }

  return {
    canvas,
    draw: (p) => draw(p),
    update,
    ready: () => job || Promise.resolve(),
    restart: () => (t0 = performance.now()),
    start() {
      if (!raf) raf = requestAnimationFrame(loop);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    destroy() {
      token++;
      cancelAnimationFrame(raf);
      raf = 0;
      canvas.remove();
      art = null;
    },
  };
}

