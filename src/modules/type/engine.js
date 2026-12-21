// Motor da aba Fontes: o texto vira uma máscara (escrito com a fonte que a
// pessoa escolheu) e a máscara vira casas; cada casa ligada é uma forma do
// Kata. Canvas 2D de propósito: as mesmas casas saem em PNG, vídeo e SVG.
import { buildAtlas, atlasKeys, ATLAS_CELL, ATLAS_GRID } from '../illusion/atlas.js';
import { GLYPH_W, GLYPH_H, glyphFor } from './glyphs.js';

const TAU = Math.PI * 2;
const LOOP_SEC = 6;
const KEY_TO_QUARTERS = { tl: 0, tr: 1, br: 2, bl: 3 };

// número fixo por casa (mesmo desenho a cada quadro)
function hash(i, j, s = 0) {
  let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const fontString = (weight, px, family) => {
  const fam = /[,"']/.test(family) || /^(serif|sans-serif|monospace|system-ui|ui-\w+)$/.test(family) ? family : `"${family}"`;
  return `${weight} ${px}px ${fam}`;
};

export function createTypeEngine(canvas) {
  const ctx = canvas.getContext('2d');
  let opts = null;
  let layoutCache = null; // casas calculadas pro tamanho atual
  let atlas = null; // { canvas, keys, order (mais vazia → mais cheia) }
  let atlasSig = '';
  let tinted = new Map();
  let raf = 0;
  let playing = false;
  let t0 = performance.now();
  let pausedAt = 0;
  let rec = null;
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: false, amt: 0 };

  // ---------- formas ----------
  async function ensureAtlas() {
    const keys = atlasKeys(opts.shapes, opts.shapeDefs);
    const sig = keys.join('|') + '|' + keys.map((k) => opts.shapeDefs[k]?.maskDataUrl?.length || 0).join(',');
    if (sig === atlasSig && atlas) return;
    atlasSig = sig;
    const c = await buildAtlas(keys, opts.shapeDefs);
    if (sig !== atlasSig) return; // chegou outra troca no meio
    // quanto cada forma ocupa: pra Tom escolher forma por tom
    const x = c.getContext('2d', { willReadFrequently: true });
    const fill = keys.map((_, k) => {
      const d = x.getImageData((k % ATLAS_GRID) * ATLAS_CELL, Math.floor(k / ATLAS_GRID) * ATLAS_CELL, ATLAS_CELL, ATLAS_CELL).data;
      let s = 0;
      for (let i = 3; i < d.length; i += 16) s += d[i];
      return s;
    });
    const order = keys.map((_, k) => k).sort((a, b) => fill[a] - fill[b]);
    atlas = { canvas: c, keys, order };
    tinted = new Map();
    kick();
  }
  function sprite(k, color) {
    const id = k + color;
    let s = tinted.get(id);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = ATLAS_CELL;
    const x = s.getContext('2d');
    x.drawImage(atlas.canvas, (k % ATLAS_GRID) * ATLAS_CELL, Math.floor(k / ATLAS_GRID) * ATLAS_CELL, ATLAS_CELL, ATLAS_CELL, 0, 0, ATLAS_CELL, ATLAS_CELL);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, ATLAS_CELL, ATLAS_CELL);
    tinted.set(id, s);
    return s;
  }
  // forma de canto: a que arredonda/chanfra uma ponta (quarto de círculo, senão triângulo)
  function cornerShape() {
    const ks = atlas.keys;
    for (const want of ['quarterCircle', 'triangle', 'cornerNotch']) {
      const k = ks.indexOf(want);
      if (k >= 0) return k;
    }
    return -1;
  }

  // ---------- texto → casas ----------
  function lines() {
    const ls = String(opts.text || '').replace(/\r/g, '').split('\n');
    return ls.length ? ls : [''];
  }

  // escreve o texto numa máscara; devolve alfa + onde cada letra caiu
  function textMask(W, H, blurPx) {
    const m = document.createElement('canvas');
    m.width = W;
    m.height = H;
    const x = m.getContext('2d', { willReadFrequently: true });
    const ls = lines();
    const lead = opts.leading / 100;
    const trackK = opts.tracking / 1000;
    const padX = W * 0.06;
    const padY = H * 0.06;
    // tamanho: 100% = o maior que cabe na largura e na altura
    x.font = fontString(opts.weight, 100, opts.font);
    const widest = Math.max(1, ...ls.map((l) => x.measureText(l).width + Math.max(0, l.length - 1) * trackK * 100));
    let px = Math.min(((W - padX * 2) / widest) * 100, (H - padY * 2) / (ls.length * lead - (lead - 1))) * (opts.size / 100);
    px = Math.max(4, px);
    x.font = fontString(opts.weight, px, opts.font);
    x.textBaseline = 'alphabetic';
    x.fillStyle = '#fff';
    if (blurPx > 0) x.filter = `blur(${blurPx}px)`;
    const fm = x.measureText('Hg');
    const asc = fm.fontBoundingBoxAscent ?? px * 0.8;
    const desc = fm.fontBoundingBoxDescent ?? px * 0.2;
    const lineH = px * lead;
    const blockH = lineH * (ls.length - 1) + asc + desc;
    let y0 = (H - blockH) / 2 + asc;
    const track = trackK * px;
    const chars = []; // por linha: [{x0,x1,idx}]
    let gi = 0;
    ls.forEach((line, li) => {
      const glyphs = [...line];
      const w = x.measureText(line).width + Math.max(0, glyphs.length - 1) * track;
      let sx = opts.align === 'left' ? padX : opts.align === 'right' ? W - padX - w : (W - w) / 2;
      const row = [];
      let pre = '';
      glyphs.forEach((ch, ci) => {
        const cx = sx + x.measureText(pre).width + ci * track;
        const cw = x.measureText(ch).width;
        x.fillText(ch, cx, y0 + li * lineH);
        row.push({ x0: cx, x1: cx + cw, idx: gi++ });
        pre += ch;
      });
      chars.push({ y0: y0 + li * lineH - asc, y1: y0 + li * lineH + desc, row, line: li });
    });
    const a = x.getImageData(0, 0, W, H).data;
    return { a, chars, total: gi, canvas: m, px };
  }
  function charAt(chars, px, py) {
    let best = chars[0];
    let bd = Infinity;
    for (const L of chars) {
      const d = py < L.y0 ? L.y0 - py : py > L.y1 ? py - L.y1 : 0;
      if (d < bd) ((bd = d), (best = L));
    }
    if (!best || !best.row.length) return { idx: 0, line: best?.line || 0 };
    let c = best.row[0];
    let cd = Infinity;
    for (const g of best.row) {
      const d = px < g.x0 ? g.x0 - px : px > g.x1 ? px - g.x1 : 0;
      if (d < cd) ((cd = d), (c = g));
    }
    return { idx: c.idx, line: best.line };
  }

  // monta a lista de casas pro tamanho W×H (k = escala, pra exportar grande)
  function build(W, H, k = 1) {
    const mode = opts.mode;
    const out = { W, H, k, cells: [], mask: null, c: 0, totalChars: 1, lines: 1 };
    if (mode === 'icons') return buildIcons(out);
    const c = Math.max(3, opts.cell * k);
    out.c = c;
    const blur = mode === 'tone' ? (opts.glow / 100) * c * 1.3 : 0;
    const M = textMask(Math.round(W), Math.round(H), blur);
    out.mask = M;
    out.totalChars = Math.max(1, M.total);
    out.lines = M.chars.length;
    const cols = Math.ceil(W / c);
    const rows = Math.ceil(H / c);
    const ox = (W - cols * c) / 2;
    const oy = (H - rows * c) / 2;
    const Wi = Math.round(W);
    const Hi = Math.round(H);
    const cov = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        let s = 0;
        for (let sy = 0; sy < 3; sy++)
          for (let sx = 0; sx < 3; sx++) {
            const px = Math.min(Wi - 1, Math.max(0, Math.floor(ox + (i + (sx + 0.5) / 3) * c)));
            const py = Math.min(Hi - 1, Math.max(0, Math.floor(oy + (j + (sy + 0.5) / 3) * c)));
            s += M.a[(py * Wi + px) * 4 + 3];
          }
        cov[j * cols + i] = s / (9 * 255);
      }
    const on = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && cov[j * cols + i] > 0.4;
    const push = (i, j, extra) => {
      const x = ox + (i + 0.5) * c;
      const y = oy + (j + 0.5) * c;
      const ch = charAt(M.chars, x, y);
      out.cells.push({ i, j, x, y, s: c, rot: 0, shape: 0, tone: 1, ring: 0, ch: ch.idx, line: ch.line, ...extra });
    };

    if (mode === 'pixel' || mode === 'fill') {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const inside = on(i, j);
          if (!inside) {
            if (opts.backdrop) push(i, j, { bg: true, tone: 0 });
            continue;
          }
          push(i, j, { tone: cov[j * cols + i] });
        }
      out.cols = cols;
      out.rows = rows;
      out.on = on;
    } else if (mode === 'outline') {
      // contorno de verdade: distância até a borda da letra (com sinal: dentro
      // positiva, fora negativa), e formas espaçadas por igual ao longo de cada
      // anel, viradas pra direção da borda. Não fica preso à grade.
      const g = Math.max(1, Math.round(c / 4));
      const gw = Math.ceil(Wi / g);
      const gh = Math.ceil(Hi / g);
      const ins = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y++)
        for (let x = 0; x < gw; x++) {
          const px = Math.min(Wi - 1, x * g + (g >> 1));
          const py = Math.min(Hi - 1, y * g + (g >> 1));
          ins[y * gw + x] = M.a[(py * Wi + px) * 4 + 3] > 127 ? 1 : 0;
        }
      const chamfer = (want) => {
        const INF = 1e9;
        const d = new Float32Array(gw * gh);
        for (let q = 0; q < d.length; q++) d[q] = ins[q] === want ? INF : 0;
        const D = Math.SQRT2;
        for (let y = 0; y < gh; y++)
          for (let x = 0; x < gw; x++) {
            const q = y * gw + x;
            if (!d[q]) continue;
            let v = d[q];
            if (x > 0) v = Math.min(v, d[q - 1] + 1);
            if (y > 0) {
              v = Math.min(v, d[q - gw] + 1);
              if (x > 0) v = Math.min(v, d[q - gw - 1] + D);
              if (x < gw - 1) v = Math.min(v, d[q - gw + 1] + D);
            }
            d[q] = v;
          }
        for (let y = gh - 1; y >= 0; y--)
          for (let x = gw - 1; x >= 0; x--) {
            const q = y * gw + x;
            if (!d[q]) continue;
            let v = d[q];
            if (x < gw - 1) v = Math.min(v, d[q + 1] + 1);
            if (y < gh - 1) {
              v = Math.min(v, d[q + gw] + 1);
              if (x < gw - 1) v = Math.min(v, d[q + gw + 1] + D);
              if (x > 0) v = Math.min(v, d[q + gw - 1] + D);
            }
            d[q] = v;
          }
        return d;
      };
      const dIn = chamfer(1); // dentro: distância até o fora
      const dOut = chamfer(0); // fora: distância até a letra
      const sd = new Float32Array(gw * gh);
      for (let q = 0; q < sd.length; q++) sd[q] = (ins[q] ? dIn[q] - 0.5 : -(dOut[q] - 0.5)) * g;
      const at = (x, y) => sd[Math.min(gh - 1, Math.max(0, y)) * gw + Math.min(gw - 1, Math.max(0, x))];
      const gap = c * (opts.spacing / 100);
      const bins = new Map();
      const key = (bx, by) => bx * 73856093 ^ by * 19349663;
      const free = (x, y) => {
        const bx = Math.floor(x / gap);
        const by = Math.floor(y / gap);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const b = bins.get(key(bx + i, by + j));
            if (b) for (const p of b) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < gap * gap * 0.92) return false;
          }
        return true;
      };
      const take = (x, y) => {
        const k2 = key(Math.floor(x / gap), Math.floor(y / gap));
        if (!bins.has(k2)) bins.set(k2, []);
        bins.get(k2).push([x, y]);
      };
      const dir = opts.ringDir === 'out' ? -1 : 1;
      for (let r = 0; r < opts.rings; r++) {
        const target = dir * (r + 0.5) * c;
        const tol = g * 0.75;
        // varre em ordem de linhas: pega o primeiro ponto livre de cada trecho
        for (let y = 0; y < gh; y++)
          for (let x = 0; x < gw; x++) {
            const v = sd[y * gw + x];
            if (Math.abs(v - target) > tol) continue;
            const px = (x + 0.5) * g;
            const py = (y + 0.5) * g;
            if (!free(px, py)) continue;
            take(px, py);
            const ang = Math.atan2(at(x, y + 1) - at(x, y - 1), at(x + 1, y) - at(x - 1, y));
            const ch = charAt(M.chars, px, py);
            out.cells.push({ i: Math.round(px / c), j: Math.round(py / c) + r * 7919, x: px, y: py, s: c, rot: 0, shape: 0, tone: 1 - r / opts.rings, ring: r, ang, ch: ch.idx, line: ch.line });
          }
      }
      if (opts.backdrop)
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) if (!on(i, j) && at(Math.floor((ox + (i + 0.5) * c) / g), Math.floor((oy + (j + 0.5) * c) / g)) < -c * (opts.ringDir === 'out' ? opts.rings + 0.5 : 0.5)) push(i, j, { bg: true, tone: 0 });
    } else if (mode === 'tone') {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const v = cov[j * cols + i];
          if (v < 0.05) {
            if (opts.backdrop) push(i, j, { bg: true, tone: 0 });
            continue;
          }
          push(i, j, { tone: v });
        }
    }
    return out;
  }

  // Só ícones: cada letra é uma grade 5×7 da tabela, sem fonte nenhuma
  function buildIcons(out) {
    const { W, H } = out;
    const ls = lines().map((l) => [...l]);
    const gapX = Math.max(0, Math.round(1 + opts.tracking / 100));
    const gapY = Math.max(1, Math.round(2 * (opts.leading / 100)));
    const lineCols = ls.map((l) => Math.max(1, l.length * (GLYPH_W + gapX) - gapX));
    const cols = Math.max(...lineCols);
    const rows = ls.length * (GLYPH_H + gapY) - gapY;
    const fit = Math.min((W * 0.88) / cols, (H * 0.88) / rows);
    const c = Math.max(2, fit * (opts.size / 100));
    out.c = c;
    out.lines = ls.length;
    const grid = new Uint8Array(cols * rows);
    const meta = [];
    let gi = 0;
    ls.forEach((line, li) => {
      const off = opts.align === 'left' ? 0 : opts.align === 'right' ? cols - lineCols[li] : Math.floor((cols - lineCols[li]) / 2);
      line.forEach((ch, ci) => {
        const g = glyphFor(ch);
        for (let y = 0; y < GLYPH_H; y++)
          for (let x = 0; x < GLYPH_W; x++)
            if (g[y][x] === '#') {
              const gx = off + ci * (GLYPH_W + gapX) + x;
              const gy = li * (GLYPH_H + gapY) + y;
              grid[gy * cols + gx] = 1;
              meta[gy * cols + gx] = { ch: gi, line: li };
            }
        gi++;
      });
    });
    out.totalChars = Math.max(1, gi);
    const ox = (W - cols * c) / 2;
    const oy = (H - rows * c) / 2;
    const on = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && grid[j * cols + i] === 1;
    // o fundo também em casas do mesmo tamanho, pra cobrir a tela toda
    const bi0 = -Math.ceil(ox / c);
    const bj0 = -Math.ceil(oy / c);
    const bi1 = cols + Math.ceil(ox / c);
    const bj1 = rows + Math.ceil(oy / c);
    for (let j = opts.backdrop ? bj0 : 0; j < (opts.backdrop ? bj1 : rows); j++)
      for (let i = opts.backdrop ? bi0 : 0; i < (opts.backdrop ? bi1 : cols); i++) {
        const inside = on(i, j);
        if (!inside && !opts.backdrop) continue;
        const m = meta[j * cols + i] || { ch: 0, line: 0 };
        out.cells.push({ i, j, x: ox + (i + 0.5) * c, y: oy + (j + 0.5) * c, s: c, rot: 0, shape: 0, tone: inside ? 1 : 0, ring: 0, ch: m.ch, line: m.line, bg: !inside });
      }
    out.cols = cols;
    out.rows = rows;
    out.on = on;
    return out;
  }

  // escolhe forma, giro e cor de cada casa (sem tempo)
  function decorate(L) {
    if (!atlas) return;
    const n = atlas.keys.length;
    const pal = opts.palette;
    const colors = pal.colors.length ? pal.colors : [pal.ink || '#f2efe6'];
    const weights = pal.weights?.length === colors.length ? pal.weights : colors.map(() => 1);
    const wsum = weights.reduce((a, b) => a + b, 0) || 1;
    const pickW = (r) => {
      let acc = 0;
      for (let q = 0; q < colors.length; q++) {
        acc += weights[q] / wsum;
        if (r <= acc) return colors[q];
      }
      return colors[colors.length - 1];
    };
    const corner = opts.corners ? cornerShape() : -1;
    const seed = opts.seed || 1;
    const bgInk = colors.length > 1 ? colors[colors.length - 1] : colors[0];
    for (const cell of L.cells) {
      const { i, j } = cell;
      const h = hash(i, j, seed);
      const h2 = hash(j, i, seed + 7);
      // forma
      let shape;
      if (opts.mode === 'tone') {
        const lv = Math.min(n - 1, Math.floor(cell.tone * n));
        shape = opts.mix ? atlas.order[lv] : 0;
      } else if (opts.mode === 'outline') shape = opts.mix ? Math.floor(cell.ring) % n : 0;
      else if (opts.mode === 'fill') shape = opts.mix ? (Math.floor(i / 2) + Math.floor(j / 2)) % n : 0;
      else shape = opts.mix ? Math.floor(h * n) : 0;
      // giro
      let q = 0;
      if (opts.turn === 'rhythm') q = (i + j) % 4;
      else if (opts.turn === 'random') q = Math.floor(h2 * 4);
      if (opts.mode === 'fill') q = (i & 1) + ((j & 1) << 1) === 1 ? 1 : (i & 1) + ((j & 1) << 1) === 2 ? 3 : (i & 1) && (j & 1) ? 2 : 0; // ladrilho espelhado 2×2
      let rot = (q * Math.PI) / 2;
      if (opts.mode === 'outline' && opts.follow && cell.ang != null) rot = cell.ang + Math.PI / 2;
      // cantos: a casa da ponta vira um canto arredondado
      if (corner >= 0 && L.on && !cell.bg) {
        const N = L.on(i, j - 1);
        const S = L.on(i, j + 1);
        const E = L.on(i + 1, j);
        const Wv = L.on(i - 1, j);
        let exposed = null;
        if (!N && !Wv && S && E) exposed = 'tl';
        else if (!N && !E && S && Wv) exposed = 'tr';
        else if (!S && !E && N && Wv) exposed = 'br';
        else if (!S && !Wv && N && E) exposed = 'bl';
        if (exposed) {
          shape = corner;
          rot = (((KEY_TO_QUARTERS[exposed] + 2) % 4) * Math.PI) / 2;
          cell.cornered = true;
        }
      }
      // cor
      let color;
      if (cell.bg) color = bgInk;
      else if (opts.colorBy === 'letter') color = colors[cell.ch % colors.length];
      else if (opts.colorBy === 'line') color = colors[cell.line % colors.length];
      else if (opts.colorBy === 'tone') {
        const ramp = colors;
        const v = opts.mode === 'outline' ? cell.ring / Math.max(1, opts.rings - 1) : 1 - cell.tone;
        color = ramp[Math.min(ramp.length - 1, Math.floor(Math.max(0, v) * ramp.length))];
      } else color = pickW(h2 * 0.999);
      cell.shape = shape;
      cell.rot = rot;
      cell.color = color;
      cell.h = h;
      // tamanho
      let sz = opts.scale / 100;
      if (opts.mode === 'tone') sz *= opts.mix ? 1 : Math.sqrt(cell.tone);
      if (cell.bg) sz *= 0.32;
      cell.size = cell.s * sz;
      // ordem de chegada (máquina de escrever): linha, depois x
      cell.order = (cell.line + (cell.x / L.W) * 0.98) / Math.max(1, L.lines);
    }
  }

  // ---------- movimento ----------
  function frame(cell, ph, L) {
    const th = ph * TAU;
    let x = cell.x;
    let y = cell.y;
    let rot = cell.rot;
    let sc = 1;
    let alpha = 1;
    const c = cell.s;
    const amp = opts.amount / 100;
    switch (opts.motion) {
      case 'wave': {
        const w = Math.sin(th + (cell.x / L.W) * TAU * 1.5 + (cell.y / L.H) * TAU * 0.5);
        y += w * c * 2.2 * amp;
        sc *= 1 + 0.25 * amp * Math.sin(th * 2 + cell.x / L.W * TAU);
        break;
      }
      case 'spin': {
        const dir = cell.h < 0.5 ? 1 : -1;
        // uma volta inteira por loop: fecha sem emenda
        rot += th * dir * (amp > 0.5 ? 2 : 1) + Math.sin(th + cell.order * TAU) * amp * 0.6;
        break;
      }
      case 'assemble': {
        // começa espalhado, junta, segura, espalha de novo
        const a = 0.5 + 0.5 * Math.cos(th);
        const s = smooth(0.42 + cell.h * 0.18, 0.95, a);
        const ang = hash(cell.i, cell.j, 99) * TAU;
        const dist = (0.15 + 0.6 * hash(cell.j, cell.i, 55)) * Math.max(L.W, L.H) * (0.3 + amp);
        x += Math.cos(ang) * dist * s;
        y += Math.sin(ang) * dist * s;
        rot += s * (cell.h - 0.5) * TAU;
        sc *= 1 - 0.6 * s;
        break;
      }
      case 'type': {
        // escreve, segura e apaga
        const u = ph;
        const reveal = u / 0.62;
        const k = smooth(cell.order, cell.order + 0.04, reveal);
        const out = smooth(0.88, 0.98, u);
        sc *= k * (1 - out);
        if (k < 1) rot += (1 - k) * Math.PI * 0.5;
        break;
      }
      case 'breathe': {
        sc *= 1 - amp * 0.7 * (0.5 + 0.5 * Math.cos(th + cell.order * TAU * 2));
        break;
      }
    }
    // mouse: empurra as formas pra longe
    if (mouse.amt > 0.001 && opts.hover !== 'off') {
      const R = Math.min(L.W, L.H) * 0.2;
      const dx = x - mouse.x * L.k;
      const dy = y - mouse.y * L.k;
      const d = Math.hypot(dx, dy);
      if (d < R * L.k) {
        const f = Math.pow(1 - d / (R * L.k), 2) * mouse.amt;
        if (opts.hover === 'push') {
          x += (dx / (d || 1)) * f * c * 4;
          y += (dy / (d || 1)) * f * c * 4;
          rot += f * Math.PI * 0.5;
        } else if (opts.hover === 'grow') sc *= 1 + f * 1.4;
        else if (opts.hover === 'spin') rot += f * Math.PI;
      }
    }
    return { x, y, rot, sc, alpha };
  }

  // ---------- desenho ----------
  function phaseAt(t) {
    return (((t * opts.speed) / LOOP_SEC) % 1 + 1) % 1;
  }
  function paint(c2, L, ph) {
    const pal = opts.palette;
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.globalCompositeOperation = 'source-over';
    c2.fillStyle = pal.bg;
    c2.fillRect(0, 0, L.W, L.H);
    if (!atlas) return;
    // Preenchida: a letra em si, com o padrão recortado na forma exata dela
    let target = c2;
    let layer = null;
    if (opts.mode === 'fill' && L.mask && opts.crisp) {
      layer = document.createElement('canvas');
      layer.width = L.W;
      layer.height = L.H;
      target = layer.getContext('2d');
    }
    if (opts.mode === 'fill' && opts.solid && L.mask) {
      // a letra cheia por baixo, na cor de fundo do padrão
      const solid = document.createElement('canvas');
      solid.width = L.W;
      solid.height = L.H;
      const sx = solid.getContext('2d');
      sx.drawImage(L.mask.canvas, 0, 0);
      sx.globalCompositeOperation = 'source-in';
      const cs = pal.colors;
      sx.fillStyle = cs.length > 1 ? cs[cs.length - 1] : pal.ink;
      sx.fillRect(0, 0, L.W, L.H);
      c2.drawImage(solid, 0, 0);
    }
    const crispFill = layer != null;
    for (const cell of L.cells) {
      if (crispFill && cell.bg) continue;
      const f = frame(cell, ph, L);
      const s = cell.size * f.sc;
      if (s < 0.3) continue;
      const g = crispFill ? target : c2;
      g.setTransform(1, 0, 0, 1, f.x, f.y);
      if (f.rot) g.rotate(f.rot);
      g.drawImage(sprite(cell.shape, cell.color), -s / 2, -s / 2, s, s);
    }
    if (layer) {
      // casas da borda também (pra cobrir a letra toda antes do recorte)
      const tx = target;
      tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'destination-in';
      tx.drawImage(L.mask.canvas, 0, 0);
      c2.setTransform(1, 0, 0, 1, 0, 0);
      c2.drawImage(layer, 0, 0);
      // o fundo de formas fica fora da letra
      if (opts.backdrop)
        for (const cell of L.cells) {
          if (!cell.bg) continue;
          const f = frame(cell, ph, L);
          const s = cell.size * f.sc;
          c2.setTransform(1, 0, 0, 1, f.x, f.y);
          if (f.rot) c2.rotate(f.rot);
          c2.drawImage(sprite(cell.shape, cell.color), -s / 2, -s / 2, s, s);
        }
    }
    c2.setTransform(1, 0, 0, 1, 0, 0);
  }

  // na Preenchida com recorte, as casas meio dentro também entram
  function fillCellsForCrisp(L) {
    if (opts.mode !== 'fill' || !opts.crisp || !L.mask) return;
    const have = new Set(L.cells.filter((c) => !c.bg).map((c) => c.j * 1e5 + c.i));
    const extra = [];
    const c = L.c;
    const cols = L.cols;
    const rows = L.rows;
    const ox = (L.W - cols * c) / 2;
    const oy = (L.H - rows * c) / 2;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        if (have.has(j * 1e5 + i)) continue;
        // perto de alguma casa ligada: entra (o recorte acerta a borda)
        let near = false;
        for (let dj = -1; dj <= 1 && !near; dj++) for (let di = -1; di <= 1 && !near; di++) if (have.has((j + dj) * 1e5 + (i + di))) near = true;
        if (!near) continue;
        const x = ox + (i + 0.5) * c;
        const y = oy + (j + 0.5) * c;
        const ch = charAt(L.mask.chars, x, y);
        extra.push({ i, j, x, y, s: c, rot: 0, shape: 0, tone: 1, ring: 0, ch: ch.idx, line: ch.line, edge: true });
      }
    L.cells.push(...extra);
  }

  function getLayout(W, H, k = 1) {
    const sig = `${W}x${H}x${k}`;
    if (layoutCache && layoutCache.sig === sig) return layoutCache;
    const L = build(W, H, k);
    fillCellsForCrisp(L);
    decorate(L);
    L.sig = sig;
    if (k === 1) layoutCache = L;
    return L;
  }

  function time() {
    return playing ? (performance.now() - t0) / 1000 : pausedAt;
  }
  function draw(t = time()) {
    if (!opts) return;
    // o mouse chega de leve
    mouse.x += (mouse.tx - mouse.x) * 0.25;
    mouse.y += (mouse.ty - mouse.y) * 0.25;
    mouse.amt += ((mouse.on ? 1 : 0) - mouse.amt) * 0.15;
    const L = getLayout(canvas.width, canvas.height);
    paint(ctx, L, opts.motion === 'none' ? 0 : phaseAt(t));
  }
  function tick() {
    raf = 0;
    if (rec) recFrame();
    else draw();
    const moving = opts && (opts.motion !== 'none' || mouse.amt > 0.002 || mouse.on);
    if (playing && (moving || rec)) raf = requestAnimationFrame(tick);
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  // ---------- API ----------
  function setOptions(o) {
    const prev = opts;
    opts = { ...o };
    const layoutKeys = ['text', 'font', 'weight', 'size', 'tracking', 'leading', 'align', 'mode', 'cell', 'glow', 'rings', 'ringDir', 'spacing', 'backdrop', 'crisp', 'fontRev'];
    const decoKeys = ['mix', 'turn', 'corners', 'colorBy', 'scale', 'seed', 'follow', 'palette', 'solid'];
    if (!prev || layoutKeys.some((k) => prev[k] !== opts[k])) layoutCache = null;
    else if (layoutCache && decoKeys.some((k) => JSON.stringify(prev[k]) !== JSON.stringify(opts[k]))) decorate(layoutCache);
    ensureAtlas().then(() => {
      if (layoutCache) decorate(layoutCache);
      kick();
    });
    kick();
  }
  function invalidate() {
    layoutCache = null;
    kick();
  }
  function setSize(w, h) {
    w = Math.round(w);
    h = Math.round(h);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    layoutCache = null;
    kick();
  }
  // posição do mouse em pixels do canvas
  function setPointer(x, y, on) {
    mouse.tx = x;
    mouse.ty = y;
    if (on && !mouse.on && mouse.amt < 0.01) ((mouse.x = x), (mouse.y = y));
    mouse.on = on;
    kick();
  }
  function start() {
    if (playing) return;
    t0 = performance.now() - pausedAt * 1000;
    playing = true;
    kick();
  }
  function stop() {
    pausedAt = time();
    playing = false;
  }

  async function exportPNG(longSide = 3000) {
    await ensureAtlas();
    const W = canvas.width;
    const H = canvas.height;
    const k = longSide / Math.max(W, H);
    const c = document.createElement('canvas');
    c.width = Math.round(W * k);
    c.height = Math.round(H * k);
    const saved = { ...mouse };
    mouse.amt = 0;
    const L = getLayout(c.width, c.height, k);
    paint(c.getContext('2d'), L, opts.motion === 'none' ? 0 : phaseAt(time()));
    Object.assign(mouse, saved);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  // SVG: as mesmas casas, cada uma com o desenho vetorial da forma
  async function exportSVG() {
    await ensureAtlas();
    const W = canvas.width;
    const H = canvas.height;
    const L = getLayout(W, H);
    const ph = opts.motion === 'none' ? 0 : phaseAt(time());
    const defs = opts.shapeDefs;
    const keys = atlas.keys;
    const masks = new Set();
    const parts = [];
    const r = (v) => Math.round(v * 100) / 100;
    const savedAmt = mouse.amt;
    mouse.amt = 0;
    for (const cell of L.cells) {
      if (opts.mode === 'fill' && opts.crisp && cell.edge) continue;
      const f = frame(cell, ph, L);
      const s = cell.size * f.sc;
      if (s < 0.3) continue;
      const key = keys[cell.shape];
      const def = defs[key];
      if (!def) continue;
      if (def.maskId) masks.add(key);
      const deg = r((f.rot * 180) / Math.PI);
      parts.push(`<g transform="translate(${r(f.x)} ${r(f.y)})${deg ? ` rotate(${deg})` : ''} translate(${r(-s / 2)} ${r(-s / 2)})">${def.draw(r(s), cell.color, 'tl')}</g>`);
    }
    mouse.amt = savedAmt;
    const maskDefs = [...masks]
      .map((k) => {
        const d = defs[k];
        return `<mask id="${d.maskId}" maskContentUnits="objectBoundingBox"><image href="${d.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></mask>`;
      })
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${maskDefs ? `<defs>${maskDefs}</defs>` : ''}<rect width="${W}" height="${H}" fill="${opts.palette.bg}"/>${parts.join('')}</svg>`;
    return new Blob([svg], { type: 'image/svg+xml' });
  }

  function pickMime() {
    const list = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  function recFrame() {
    const t = (performance.now() - rec.start) / 1000;
    if (t >= rec.dur) {
      rec.recorder.stop();
      return;
    }
    draw(rec.from + t);
    rec.track.requestFrame?.();
  }
  function recordLoop(onDone) {
    if (rec || !window.MediaRecorder) return onDone?.(null);
    const stream = canvas.captureStream(0);
    const mimeType = pickMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 16e6 } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const type = recorder.mimeType || mimeType || 'video/webm';
      rec = null;
      onDone?.({ blob: new Blob(chunks, { type }), mimeType: type });
    };
    // começa no zero do loop, pra o vídeo fechar certinho
    const per = LOOP_SEC / opts.speed;
    const now = time();
    rec = { recorder, track: stream.getVideoTracks()[0], start: performance.now(), dur: per, from: Math.ceil(now / per) * per };
    recorder.start();
    recFrame();
    if (!playing) start();
    kick();
  }

  function dispose() {
    cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
    if (rec) rec.recorder.stop();
  }

  return {
    setOptions,
    setSize,
    setPointer,
    invalidate,
    start,
    stop,
    renderAt: (t) => draw(t),
    exportPNG,
    exportSVG,
    recordLoop,
    isRecording: () => !!rec,
    dispose,
    _layout: () => layoutCache,
  };
}
