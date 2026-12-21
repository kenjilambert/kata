// Motor da aba Fontes: o texto vira uma máscara (escrito com a fonte que a
// pessoa escolheu) e a máscara vira casas; cada casa ligada é uma forma do
// Kata. Canvas 2D de propósito: as mesmas casas saem em PNG, vídeo e SVG.
//
// Por cima das casas, o que deixa a letra virar pôster:
//   curva       — o texto num arco, num círculo, em onda, inchado ou inclinado
//   3D          — cada casa vira um bloco com lado e topo nas cores do tema
//   repetir     — a palavra em fileiras que enchem o quadro (e podem andar)
//   letra a letra — cor, tamanho, forma e giro de uma letra só
//   fundo       — formas pequenas ou um padrão cheio; vazado, a letra é o buraco
//   explodir    — o mouse espalha as formas; o clique solta uma onda
import { buildAtlas, atlasKeys, ATLAS_CELL, ATLAS_GRID } from '../illusion/atlas.js';
import { GLYPH_W, GLYPH_H, MARK_TOP, MARK_BOTTOM, glyphFor } from './glyphs.js';
import { relativeLuminance } from '../../core/color.js';

const TAU = Math.PI * 2;
const LOOP_SEC = 6;
const KEY_TO_QUARTERS = { tl: 0, tr: 1, br: 2, bl: 3 };
const EXT_DIRS = { ur: [1, -1], ul: [-1, -1], dr: [1, 1], dl: [-1, 1] };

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
const fontString = (weight, px, family) => `${weight} ${px}px ${familyCss(family)}`;
const familyCss = (family) => (/[,"']/.test(family) || /^(serif|sans-serif|monospace|system-ui|ui-\w+)$/.test(family) ? family : `"${family}"`);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
  let recLayout = null; // as casas no tamanho do vídeo, enquanto grava
  let disposed = false;
  let layerCv = null; // camada do recorte exato, reaproveitada entre quadros
  let atlasJob = null; // atlas em construção (não começa outro igual)
  let lastItems = []; // o que foi desenhado na tela (pra achar a letra clicada)
  const bursts = []; // ondas soltas pelo clique
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: false, amt: 0 };

  // ---------- formas ----------
  function ensureAtlas() {
    const keys = atlasKeys(opts.shapes, opts.shapeDefs);
    const sig = keys.join('|') + '|' + keys.map((k) => opts.shapeDefs[k]?.maskDataUrl?.length || 0).join(',');
    if (sig === atlasSig && atlas) return Promise.resolve();
    // o mesmo atlas já está saindo: espera esse em vez de montar outro
    if (sig === atlasSig && atlasJob) return atlasJob;
    atlasSig = sig;
    const job = loadAtlas(keys, sig).finally(() => {
      if (atlasJob === job) atlasJob = null;
    });
    atlasJob = job;
    return job;
  }
  async function loadAtlas(keys, sig) {
    const c = await buildAtlas(keys, opts.shapeDefs);
    if (sig !== atlasSig || disposed) return; // chegou outra troca no meio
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
    if (layoutCache) decorate(layoutCache);
    if (recLayout) decorate(recLayout);
    kick();
  }
  function sprite(k, color) {
    const id = k + color;
    let s = tinted.get(id);
    if (s) return s;
    // teto: arrastar a cor cria um tom por quadro; o mais velho sai
    if (tinted.size > 256) tinted.delete(tinted.keys().next().value);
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
  const bgPattern = () => opts.bgPat || (opts.backdrop ? 'dots' : 'none');

  // ---------- texto → casas ----------
  function lines() {
    // NFC: acento colado vindo de PDF/Mac (A + ~) vira uma letra só (Ã)
    const ls = String(opts.text || '').normalize('NFC').replace(/\r/g, '').split('\n');
    // repetindo (ou no arco e na roda), a palavra vira uma linha só
    if (opts.repeat || opts.curve === 'circle' || opts.curve === 'arc') return [ls.map((l) => l.trim()).filter(Boolean).join(' ') + (opts.curve === 'circle' && !opts.repeat ? ' ' : '')];
    return ls.length ? ls : [''];
  }

  // escreve o texto numa máscara; devolve alfa + onde cada letra caiu
  // repetindo: o tamanho da letra pela altura da fileira, e a largura do
  // ladrilho = a palavra + um respiro (a fileira emenda sem costura)
  function tileFit(H) {
    const m = document.createElement('canvas').getContext('2d');
    m.font = fontString(opts.weight, 100, opts.font);
    const l = lines()[0];
    const fm = m.measureText('Hg');
    const hh = (fm.fontBoundingBoxAscent ?? 80) + (fm.fontBoundingBoxDescent ?? 20);
    let px = Math.max(4, ((H * 0.92) / hh) * 100 * (opts.size / 100));
    const trackK = opts.tracking / 1000;
    let w = ((m.measureText(l).width + Math.max(0, [...l].length - 1) * trackK * 100) * px) / 100;
    let gap = px * 0.45;
    // frase longa: o ladrilho passava do limite do canvas (~32k px) e a letra
    // sumia; acima do teto a letra encolhe pra caber
    // (com teto fixo: exportando grande, H*8 sozinho passava dos 32k)
    const budget = Math.min(30000, Math.max(8192, H * 8));
    if (w + gap > budget) {
      const s = budget / (w + gap);
      px *= s;
      w *= s;
      gap *= s;
    }
    return { px, padX: gap / 2, W: Math.max(8, Math.ceil(w + gap)) };
  }

  // grow: engrossa o traço (fonte fina em casa grande não quebra a letra)
  function textMask(W, H, blurPx, grow = 0, force = null) {
    const m = document.createElement('canvas');
    m.width = W;
    m.height = H;
    const x = m.getContext('2d', { willReadFrequently: true });
    const ls = lines();
    const lead = opts.leading / 100;
    const trackK = opts.tracking / 1000;
    const padX = force ? force.padX : W * 0.06;
    const padY = H * 0.06;
    // tamanho: 100% = o maior que cabe na largura e na altura
    x.font = fontString(opts.weight, 100, opts.font);
    const widest = Math.max(1, ...ls.map((l) => x.measureText(l).width + Math.max(0, [...l].length - 1) * trackK * 100));
    let px = Math.min(((W - padX * 2) / widest) * 100, (H - padY * 2) / (ls.length * lead - (lead - 1))) * (opts.size / 100);
    px = force ? force.px : Math.max(4, px);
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
    const placed = []; // por linha: texto, x e linha de base (pro SVG)
    let gi = 0;
    ls.forEach((line, li) => {
      const glyphs = [...line];
      const w = x.measureText(line).width + Math.max(0, glyphs.length - 1) * track;
      let sx = force ? padX : opts.align === 'left' ? padX : opts.align === 'right' ? W - padX - w : (W - w) / 2;
      const row = [];
      let pre = '';
      glyphs.forEach((ch, ci) => {
        // com o kern do par anterior (o <text> do SVG kerna igual)
        const cw = x.measureText(ch).width;
        const cx = sx + x.measureText(pre + ch).width - cw + ci * track;
        x.fillText(ch, cx, y0 + li * lineH);
        if (grow > 0) {
          x.lineWidth = grow;
          x.lineJoin = 'round';
          x.strokeStyle = '#fff';
          x.strokeText(ch, cx, y0 + li * lineH);
        }
        row.push({ x0: cx, x1: cx + cw, idx: gi++ });
        pre += ch;
      });
      chars.push({ y0: y0 + li * lineH - asc, y1: y0 + li * lineH + desc, row, line: li });
      placed.push({ text: line, x: sx, y: y0 + li * lineH });
    });
    const a = x.getImageData(0, 0, W, H).data;
    return { a, chars, total: gi, canvas: m, px, track, placed };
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

  // espessura do traço da letra, em pixels (área / borda): letra fina pede
  // um limite menor pra casa ligar, senão o traço some entre duas casas
  function strokeWidth(M, Wi, Hi) {
    const st = 2;
    let A = 0;
    let B = 0;
    const al = (x, y) => M.a[(y * Wi + x) * 4 + 3] > 127;
    for (let y = st; y < Hi - st; y += st)
      for (let x = st; x < Wi - st; x += st) {
        if (!al(x, y)) continue;
        A++;
        if (!al(x + st, y) || !al(x - st, y) || !al(x, y + st) || !al(x, y - st)) B++;
      }
    return B ? (2 * st * A) / B : Infinity;
  }

  // monta a lista de casas pro tamanho W×H (k = escala, pra exportar grande)
  function build(W, H, k = 1) {
    const mode = opts.mode;
    const bgOn = bgPattern() !== 'none';
    const out = { W, H, k, cells: [], mask: null, c: 0, totalChars: 1, lines: 1 };
    if (mode === 'icons') return buildIcons(out, bgOn);
    const c = Math.max(3, opts.cell * k);
    out.c = c;
    const blur = mode === 'tone' ? (opts.glow / 100) * c * 1.3 : 0;
    let force = null;
    if (opts.repeat) {
      force = tileFit(H);
      W = out.W = force.W;
    }
    let M = textMask(Math.round(W), Math.round(H), blur, 0, force);
    out.mask = M;
    out.totalChars = Math.max(1, M.total);
    out.lines = M.chars.length;
    const cols = Math.ceil(W / c);
    const rows = Math.ceil(H / c);
    const ox = (W - cols * c) / 2;
    const oy = (H - rows * c) / 2;
    const Wi = Math.round(W);
    const Hi = Math.round(H);
    const SS = 4;
    // Pixel com traço fino (peso leve, casa grande): a máscara usada pra ligar
    // as casas ganha um traço por fora até ficar da largura de uma casa, e a
    // letra não quebra no meio
    let A = M;
    const sw = mode === 'pixel' || mode === 'fill' ? strokeWidth(M, Wi, Hi) : Infinity;
    if (mode === 'pixel' && sw < c * 0.9) A = textMask(Wi, Hi, 0, c * 0.9 - sw, force);
    const cov = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        let s = 0;
        for (let sy = 0; sy < SS; sy++)
          for (let sx = 0; sx < SS; sx++) {
            const px = Math.min(Wi - 1, Math.max(0, Math.floor(ox + (i + (sx + 0.5) / SS) * c)));
            const py = Math.min(Hi - 1, Math.max(0, Math.floor(oy + (j + (sy + 0.5) / SS) * c)));
            s += A.a[(py * Wi + px) * 4 + 3];
          }
        cov[j * cols + i] = s / (SS * SS * 255);
      }
    // Preenchida: com traço fino o limite cai (o recorte exato acerta a borda)
    const thr = mode === 'fill' ? Math.max(0.14, Math.min(0.4, 0.4 * (sw / (1.6 * c)))) : 0.4;
    out.thr = thr;
    const on = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && cov[j * cols + i] > thr;
    const push = (i, j, extra) => {
      const x = ox + (i + 0.5) * c;
      const y = oy + (j + 0.5) * c;
      const ch = charAt(M.chars, x, y);
      out.cells.push({ i, j, x, y, s: c, rot: 0, shape: 0, tone: 1, ring: 0, ch: ch.idx, line: ch.line, ...extra });
    };

    if (mode === 'pixel' || mode === 'fill') {
      // Preenchida vazada: o padrão em tudo, o recorte exato faz o buraco
      const allBg = mode === 'fill' && opts.crisp && opts.knock && bgPattern() === 'full' && !opts.repeat && (opts.curve || 'none') === 'none';
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          if (allBg) push(i, j, { bg: true, tone: 0 });
          if (!on(i, j)) {
            if (allBg) continue;
            if (bgOn) push(i, j, { bg: true, tone: 0 });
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
      const key = (bx, by) => (bx * 73856093) ^ (by * 19349663);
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
      if (bgOn)
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) if (!on(i, j) && at(Math.floor((ox + (i + 0.5) * c) / g), Math.floor((oy + (j + 0.5) * c) / g)) < -c * (opts.ringDir === 'out' ? opts.rings + 0.5 : 0.5)) push(i, j, { bg: true, tone: 0 });
    } else if (mode === 'tone') {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const v = cov[j * cols + i];
          if (v < 0.05) {
            if (bgOn) push(i, j, { bg: true, tone: 0 });
            continue;
          }
          push(i, j, { tone: v });
        }
    }
    return out;
  }

  // Só ícones: cada letra é uma grade 5×7 da tabela, sem fonte nenhuma. Linha
  // com acento ganha fileiras em cima (e embaixo, se tiver cedilha)
  function buildIcons(out, bgOn) {
    let { W } = out;
    const { H } = out;
    const ls = lines().map((l) => [...l]);
    const gs = ls.map((l) => l.map((ch) => glyphFor(ch)));
    const gapX = Math.max(0, Math.round(1 + opts.tracking / 100));
    const gapY = Math.max(1, Math.round(2 * (opts.leading / 100)));
    const lineCols = ls.map((l) => Math.max(1, l.length * (GLYPH_W + gapX) - gapX));
    const tops = gs.map((l) => (l.some((g) => g.top) ? MARK_TOP : 0));
    const bots = gs.map((l) => (l.some((g) => g.bottom) ? MARK_BOTTOM : 0));
    const lineY = [];
    let yy = 0;
    gs.forEach((_, li) => {
      lineY.push(yy + tops[li]);
      yy += tops[li] + GLYPH_H + bots[li] + gapY;
    });
    const cols = Math.max(...lineCols);
    const rows = yy - gapY;
    let c;
    if (opts.repeat) {
      // fileira: a letra pela altura, e o ladrilho = a palavra + 2 casas de respiro
      c = Math.max(2, ((H * 0.9) / rows) * (opts.size / 100));
      W = out.W = Math.ceil((cols + 2) * c);
    } else c = Math.max(2, Math.min((W * 0.88) / cols, (H * 0.88) / rows) * (opts.size / 100));
    out.c = c;
    out.lines = ls.length;
    const grid = new Uint8Array(cols * rows);
    const meta = [];
    let gi = 0;
    const put = (gx, gy, ch, li) => {
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return;
      grid[gy * cols + gx] = 1;
      meta[gy * cols + gx] = { ch, line: li };
    };
    gs.forEach((line, li) => {
      const off = opts.align === 'left' ? 0 : opts.align === 'right' ? cols - lineCols[li] : Math.floor((cols - lineCols[li]) / 2);
      line.forEach((g, ci) => {
        const x0 = off + ci * (GLYPH_W + gapX);
        const y0 = lineY[li];
        for (let y = 0; y < GLYPH_H; y++) for (let x = 0; x < GLYPH_W; x++) if (g.rows[y][x] === '#') put(x0 + x, y0 + y, gi, li);
        if (g.top) for (let y = 0; y < 2; y++) for (let x = 0; x < GLYPH_W; x++) if (g.top[y][x] === '#') put(x0 + x, y0 - MARK_TOP + y, gi, li);
        if (g.bottom) for (let y = 0; y < 2; y++) for (let x = 0; x < GLYPH_W; x++) if (g.bottom[y][x] === '#') put(x0 + x, y0 + GLYPH_H + y, gi, li);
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
    for (let j = bgOn ? bj0 : 0; j < (bgOn ? bj1 : rows); j++)
      for (let i = bgOn ? bi0 : 0; i < (bgOn ? bi1 : cols); i++) {
        const inside = on(i, j);
        if (!inside && !bgOn) continue;
        const m = meta[j * cols + i] || { ch: 0, line: 0 };
        out.cells.push({ i, j, x: ox + (i + 0.5) * c, y: oy + (j + 0.5) * c, s: c, rot: 0, shape: 0, tone: inside ? 1 : 0, ring: 0, ch: m.ch, line: m.line, bg: !inside });
      }
    out.cols = cols;
    out.rows = rows;
    out.on = on;
    return out;
  }

  // escolhe forma, giro, cor e tamanho de cada casa (sem tempo)
  function decorate(L) {
    if (!atlas || !opts) return;
    const n = atlas.keys.length;
    const pal = opts.palette;
    const colors = pal.colors.length ? pal.colors : [pal.ink || '#f2efe6'];
    const weights = pal.weights?.length === colors.length ? pal.weights : colors.map(() => 1);
    const wsum = weights.reduce((a, b) => a + b, 0) || 1;
    const pickW = (r) => {
      let acc = 0;
      for (let q = 0; q < colors.length; q++) {
        acc += weights[q] / wsum;
        if (r <= acc) return q;
      }
      return colors.length - 1;
    };
    const corner = opts.corners ? cornerShape() : -1;
    const seed = opts.seed || 1;
    const darkest = [...colors].sort((a, b) => relativeLuminance(a) - relativeLuminance(b))[0];
    const bgPat = bgPattern();
    const fullBg = bgPat === 'full';
    const knock = fullBg && opts.knock;
    const ovs = opts.letters || {};
    // vazado: uma placa de cor por baixo do padrão (a letra fica no fundo do tema)
    const plateI = knock && colors.length > 2 ? colors.indexOf(darkest) : -1;
    L.plate = knock ? (plateI >= 0 ? darkest : null) : null;
    const pickBg = (r) => {
      if (plateI < 0) return pickW(r);
      const q = pickW(r);
      return q === plateI ? (q + 1) % colors.length : q;
    };
    // centro de cada letra (pra crescer/encolher em volta dele)
    const cen = new Map();
    for (const cell of L.cells) {
      if (cell.bx == null) ((cell.bx = cell.x), (cell.by = cell.y));
      if (cell.bg) continue;
      const e = cen.get(cell.ch) || [0, 0, 0];
      e[0] += cell.bx;
      e[1] += cell.by;
      e[2]++;
      cen.set(cell.ch, e);
    }
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const cell of L.cells) {
      const { i, j } = cell;
      const h = hash(i, j, seed);
      const h2 = hash(j, i, seed + 7);
      const ov = cell.bg ? null : ovs[cell.ch];
      // forma
      let shape;
      if (cell.bg && fullBg) shape = Math.floor(hash(i, j, seed + 3) * n);
      else if (opts.mode === 'tone') {
        const lv = Math.min(n - 1, Math.floor(cell.tone * n));
        shape = opts.mix ? atlas.order[lv] : 0;
      } else if (opts.mode === 'outline') shape = opts.mix ? Math.floor(cell.ring) % n : 0;
      else if (opts.mode === 'fill') shape = opts.mix ? (Math.floor(i / 2) + Math.floor(j / 2)) % n : 0;
      else shape = opts.mix ? Math.floor(h * n) : 0;
      // giro
      let q = 0;
      if (opts.turn === 'rhythm') q = (((i + j) % 4) + 4) % 4;
      else if (opts.turn === 'random' || (cell.bg && fullBg)) q = Math.floor(h2 * 4);
      if (opts.mode === 'fill' && !cell.bg) q = (i & 1) + ((j & 1) << 1) === 1 ? 1 : (i & 1) + ((j & 1) << 1) === 2 ? 3 : i & 1 && j & 1 ? 2 : 0; // ladrilho espelhado 2×2
      let rot = (q * Math.PI) / 2;
      if (opts.mode === 'outline' && opts.follow && cell.ang != null) rot = cell.ang + Math.PI / 2;
      // cantos: a casa da ponta vira um canto arredondado
      cell.cornered = false;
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
      let ci;
      if (cell.bg) ci = fullBg && knock ? pickBg(hash(i, j, seed + 11) * 0.999) : -1;
      else if (opts.colorBy === 'letter') ci = cell.ch % colors.length;
      else if (opts.colorBy === 'line') ci = cell.line % colors.length;
      else if (opts.colorBy === 'tone') {
        const v = opts.mode === 'outline' ? cell.ring / Math.max(1, opts.rings - 1) : 1 - cell.tone;
        ci = Math.min(colors.length - 1, Math.floor(Math.max(0, v) * colors.length));
      } else ci = pickW(h2 * 0.999);
      // letra a letra: o que a pessoa mudou numa letra vence
      let ls = 1;
      if (ov) {
        if (ov.color != null) ci = ov.color % colors.length;
        if (ov.shape != null && n) shape = ov.shape % n;
        if (ov.turn) rot += (ov.turn * Math.PI) / 2;
        if (ov.size && ov.size !== 100) ls = ov.size / 100;
      }
      if (ls !== 1) {
        const e = cen.get(cell.ch);
        const cx = e[0] / e[2];
        const cy = e[1] / e[2];
        cell.x = cx + (cell.bx - cx) * ls;
        cell.y = cy + (cell.by - cy) * ls;
      } else ((cell.x = cell.bx), (cell.y = cell.by));
      cell.shape = shape;
      cell.rot = rot;
      cell.ci = ci;
      cell.color = ci < 0 ? darkest : colors[ci];
      cell.h = h;
      // tamanho
      let sz = opts.scale / 100;
      if (opts.mode === 'tone' && !cell.bg) sz *= opts.mix ? 1 : Math.sqrt(cell.tone);
      if (cell.bg && !fullBg) sz *= 0.32;
      cell.size = cell.s * sz * ls;
      // ordem de chegada (máquina de escrever): linha, depois x
      cell.order = (cell.line + (cell.x / L.W) * 0.98) / Math.max(1, L.lines);
      if (!cell.bg) {
        x0 = Math.min(x0, cell.x - cell.s / 2);
        x1 = Math.max(x1, cell.x + cell.s / 2);
        y0 = Math.min(y0, cell.y - cell.s / 2);
        y1 = Math.max(y1, cell.y + cell.s / 2);
      }
    }
    L.ext = x0 < x1 ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: L.W, y1: L.H };
  }

  // ---------- fileiras (repetir) ----------
  function instances(L, pm) {
    if (!opts.repeat) return [{ dx: 0, dy: 0, row: 0, flip: false, shift: 0 }];
    const P = L.W; // largura do ladrilho: a fileira emenda a cada P
    const out = [];
    for (let r = 0; r < L.rowsN; r++) {
      const dir = r % 2 ? -1 : 1;
      let sx = r * ((opts.offset ?? 0) / 100) * P;
      // uma volta do loop = a fileira anda exatamente um ladrilho: emenda
      if (opts.marquee) sx += pm * P * dir;
      sx = ((sx % P) + P) % P;
      const flip = opts.rowAlt === 'mirror' && r % 2 === 1;
      const shift = opts.rowAlt === 'colors' ? r : 0;
      const dy = r * L.H;
      for (let x = sx - P; x < L.CW + P; x += P) out.push({ dx: x, dy, row: r, flip, shift, first: Math.abs(x - sx) < 0.5 });
    }
    return out;
  }


  // ---------- curva: o texto num arco, círculo, onda... ----------
  function curveAt(x, y, pm, L) {
    const kind = opts.curve || 'none';
    if (kind === 'none') return { x, y, rot: 0, sc: 1 };
    const W = L.CW;
    const H = L.CH;
    const amt = (opts.bend ?? 50) / 100;
    const an = opts.curveMove ? pm * TAU : 0;
    // o bloco de texto (com repetição, o quadro todo)
    const e = opts.repeat ? { x0: 0, y0: 0, x1: W, y1: H } : L.ext;
    const mx = (e.x0 + e.x1) / 2;
    const my = (e.y0 + e.y1) / 2;
    const u = x - mx;
    const v = y - my;
    if (kind === 'arc') {
      const a = amt * (opts.curveMove ? 0.7 + 0.3 * Math.sin(an) : 1);
      if (a < 0.002) return { x, y, rot: 0, sc: 1 };
      const R = (W * 0.5) / (a * 1.6);
      const th = u / R;
      const r = R - v;
      if (r <= 0) return null;
      const thMax = (W * 0.5) / R;
      const lift = (R * (1 - Math.cos(thMax))) / 2;
      return { x: W / 2 + r * Math.sin(th), y: H / 2 + (my - H / 2) + R - r * Math.cos(th) - lift, rot: th, sc: Math.max(1, r / R) };
    }
    if (kind === 'circle') {
      const R = Math.min(W, H) * 0.3;
      const fill = 0.45 + amt * 0.55; // quanto da volta o texto ocupa
      const tw = Math.max(1, e.x1 - e.x0);
      const th0 = Math.max(1, e.y1 - e.y0);
      const s = Math.min((TAU * R * fill) / tw, (R * 0.75) / th0);
      const th = (u * s) / R + an;
      const r = R - v * s;
      if (r <= 0) return null;
      return { x: W / 2 + r * Math.sin(th), y: H / 2 - r * Math.cos(th), rot: th, sc: s * Math.max(1, r / R) }; // por fora as casas abrem: crescem junto
    }
    if (kind === 'wave') {
      const f = 1.5;
      const A = H * 0.1 * amt;
      const p = (x / W) * TAU * f + an;
      return { x, y: y + Math.sin(p) * A, rot: Math.atan((Math.cos(p) * A * TAU * f) / W), sc: 1 };
    }
    if (kind === 'bulge') {
      const R0 = Math.min(W, H) * 0.5;
      const d2 = (u * u + v * v) / (R0 * R0);
      const a = amt * (opts.curveMove ? 0.55 + 0.45 * Math.sin(an) : 1);
      const k = 1 + a * 0.9 * Math.max(0, 1 - d2);
      return { x: mx + u * k, y: my + v * k, rot: 0, sc: k };
    }
    if (kind === 'skew') {
      const a = amt * (opts.curveMove ? Math.sin(an) : 1);
      return { x: x - v * a * 0.7, y, rot: 0, sc: 1 };
    }
    return { x, y, rot: 0, sc: 1 };
  }

  // ---------- movimento ----------
  function frame(cell, L, inst, ph, pm, live) {
    const th = ph * TAU;
    let x = cell.x;
    let y = cell.y;
    let rot = cell.rot;
    let sc = 1;
    const c = cell.s;
    const amp = opts.amount / 100;
    if (inst.flip) ((x = L.W - x), (rot = -rot));
    x += inst.dx;
    y += inst.dy;
    switch (opts.motion) {
      case 'wave': {
        const w = Math.sin(th + (cell.x / L.W) * TAU * 1.5 + (cell.y / L.H) * TAU * 0.5);
        y += w * c * 2.2 * amp;
        sc *= 1 + 0.25 * amp * Math.sin(th * 2 + (cell.x / L.W) * TAU);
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
        const reveal = ph / 0.62;
        const k = smooth(cell.order, cell.order + 0.04, reveal);
        const out = smooth(0.88, 0.98, ph);
        sc *= k * (1 - out);
        if (k < 1) rot += (1 - k) * Math.PI * 0.5;
        break;
      }
      case 'breathe': {
        sc *= 1 - amp * 0.7 * (0.5 + 0.5 * Math.cos(th + cell.order * TAU * 2));
        break;
      }
    }
    const cv = curveAt(x, y, pm, L);
    if (!cv) return null;
    x = cv.x;
    y = cv.y;
    rot += cv.rot;
    sc *= cv.sc;
    if (live) {
      // mouse
      if (mouse.amt > 0.001 && opts.hover && opts.hover !== 'off') {
        const R = Math.min(L.CW, L.CH) * (opts.hover === 'explode' ? 0.28 : 0.2);
        const dx = x - mouse.x;
        const dy = y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          const f = Math.pow(1 - d / R, opts.hover === 'explode' ? 1.5 : 2) * mouse.amt;
          if (opts.hover === 'push') {
            x += (dx / (d || 1)) * f * c * 4;
            y += (dy / (d || 1)) * f * c * 4;
            rot += f * Math.PI * 0.5;
          } else if (opts.hover === 'explode') {
            x += (dx / (d || 1)) * f * R * 0.85;
            y += (dy / (d || 1)) * f * R * 0.85;
            rot += f * Math.PI * 2 * (cell.h - 0.5);
            sc *= 1 - 0.4 * f;
          } else if (opts.hover === 'grow') sc *= 1 + f * 1.4;
          else if (opts.hover === 'spin') rot += f * Math.PI;
        }
      }
      // ondas do clique: saem de onde clicou, empurram e voltam
      if (bursts.length) {
        const now = performance.now();
        const span = Math.max(L.CW, L.CH);
        for (const b of bursts) {
          const age = (now - b.t) / 1000;
          const dx = x - b.x;
          const dy = y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          const a = age - d / (span * 0.9);
          if (a <= 0 || a > 1.4) continue;
          const k = Math.sin((a / 1.4) * Math.PI);
          x += (dx / d) * k * c * 7;
          y += (dy / d) * k * c * 7;
          rot += k * Math.PI * (cell.h - 0.5) * 2;
          sc *= 1 - 0.35 * k;
        }
      }
    }
    return { x, y, rot, sc, fx: inst.flip ? -1 : 1 };
  }

  // ---------- desenho ----------
  function phaseAt(t) {
    return ((((t * opts.speed) / LOOP_SEC) % 1) + 1) % 1;
  }
  const simpleLayout = () => !opts.repeat && (opts.curve || 'none') === 'none';
  const is3D = () => !!opts.depth3d && !(opts.mode === 'fill' && opts.crisp && simpleLayout());

  // cores das faces do bloco: topo claro, lado escuro, sempre diferentes da frente
  function faceColors(front) {
    const ramp = opts.palette.ramp?.length ? opts.palette.ramp : opts.palette.colors;
    const top = ramp.find((c) => c !== front) || front;
    const side = [...ramp].reverse().find((c) => c !== front && c !== top) || opts.palette.ink;
    return { top, side };
  }

  // quadrado de lado s, girado, em volta de (x, y) (sentido horário na tela)
  function square(x, y, s, rot) {
    const h = s / 2;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    return [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ].map(([a, b]) => [x + a * cr - b * sr, y + a * sr + b * cr]);
  }

  // tudo o que vai ser desenhado, na ordem: fundo, depois letras
  function collect(L, ph, pm, live) {
    const simple = simpleLayout();
    const crisp = opts.mode === 'fill' && opts.crisp && !!L.mask && simple;
    const bgPat = bgPattern();
    const knock = bgPat === 'full' && !!opts.knock;
    const cube = is3D();
    const colors = opts.palette.colors.length ? opts.palette.colors : [opts.palette.ink];
    const bg = [];
    const txt = [];
    for (const inst of instances(L, pm))
      for (const cell of L.cells) {
        if (cell.edge && !crisp) continue;
        if (!cell.bg && knock && !crisp) continue;
        const f = frame(cell, L, inst, ph, pm, live);
        if (!f) continue;
        const s = cell.size * f.sc;
        if (s < 0.3) continue;
        const m = s * (cube ? 1.8 + (opts.depth ?? 100) / 100 : 1) + 2;
        if (f.x < -m || f.y < -m || f.x > L.CW + m || f.y > L.CH + m) continue;
        const color = !cell.bg && inst.shift && cell.ci >= 0 ? colors[(cell.ci + inst.shift) % colors.length] : cell.color;
        (cell.bg ? bg : txt).push({ cell, inst, x: f.x, y: f.y, rot: f.rot, s, fx: f.fx, shape: cell.shape, color });
      }
    const img = (it) => ({ k: 'img', x: it.x, y: it.y, rot: it.rot, s: it.s, fx: it.fx, shape: it.shape, color: it.color });
    const bgOps = [];
    for (const it of bg) {
      if (L.plate) {
        bgOps.push({ k: 'poly', pts: square(it.x, it.y, it.cell.s * (it.s / it.cell.size) + 0.5, it.rot), color: L.plate });
      }
      bgOps.push(img(it));
    }
    let txtOps;
    if (cube) {
      // blocos: primeiro os lados de todos (do fundo pra frente), depois as
      // frentes por cima — todas as frentes estão no mesmo plano, na frente
      const [sx, sy] = EXT_DIRS[opts.extDir] || EXT_DIRS.ur;
      const dk = ((opts.depth ?? 100) / 100) * 0.7071;
      const sides = [];
      const fronts = [];
      const sorted = [...txt].sort((a, b) => -(a.x * sx + a.y * sy) + (b.x * sx + b.y * sy));
      for (const it of sorted) {
        const P = square(it.x, it.y, it.s, it.rot);
        const ex = it.s * dk * sx;
        const ey = it.s * dk * sy;
        const fc = faceColors(it.color);
        for (let q = 0; q < 4; q++) {
          const a = P[q];
          const b = P[(q + 1) % 4];
          // normal pra fora da aresta (quadrado em sentido horário na tela)
          const nx = b[1] - a[1];
          const ny = a[0] - b[0];
          if (nx * ex + ny * ey <= 0) continue;
          sides.push({ k: 'poly', pts: [a, b, [b[0] + ex, b[1] + ey], [a[0] + ex, a[1] + ey]], color: Math.abs(ny) > Math.abs(nx) ? fc.top : fc.side });
        }
        fronts.push({ k: 'poly', pts: P, color: it.color });
        // a forma na frente do bloco, na cor do topo (clara)
        fronts.push({ k: 'img', x: it.x, y: it.y, rot: it.rot, s: it.s * 0.78, fx: it.fx, shape: it.shape, color: fc.top === it.color ? fc.side : fc.top });
      }
      txtOps = [...sides, ...fronts];
    } else txtOps = txt.map(img);
    return { bgOps, txtOps, txt, crisp, knock, simple };
  }

  function drawOps(g, ops) {
    for (const o of ops) {
      if (o.k === 'poly') {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = o.color;
        g.beginPath();
        o.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        g.closePath();
        g.fill();
        // sem fresta entre faces vizinhas
        g.strokeStyle = o.color;
        g.lineWidth = 0.6;
        g.stroke();
        continue;
      }
      g.setTransform(1, 0, 0, 1, o.x, o.y);
      if (o.rot) g.rotate(o.rot);
      if (o.fx < 0) g.scale(-1, 1);
      g.drawImage(sprite(o.shape, o.color), -o.s / 2, -o.s / 2, o.s, o.s);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // opaque: pinta o fundo mesmo com "Sem fundo" ligado (vídeo e Textura)
  function paint(c2, L, t, live, opaque = false) {
    const pal = opts.palette;
    const ph = opts.motion === 'none' ? 0 : phaseAt(t);
    const pm = phaseAt(t);
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.globalCompositeOperation = 'source-over';
    const clear = !!opts.noBg && !opaque;
    if (clear) c2.clearRect(0, 0, L.CW, L.CH);
    else {
      c2.fillStyle = pal.bg;
      c2.fillRect(0, 0, L.CW, L.CH);
    }
    if (!atlas) return;
    const C = collect(L, ph, pm, live);
    if (live) lastItems = C.txt;
    if (C.crisp && C.knock) {
      // vazado na Preenchida: o padrão em tudo, a letra exata é o buraco
      drawOps(c2, C.bgOps);
      c2.globalCompositeOperation = 'destination-out';
      c2.drawImage(L.mask.canvas, 0, 0);
      if (!clear) {
        c2.globalCompositeOperation = 'destination-over';
        c2.fillStyle = pal.bg;
        c2.fillRect(0, 0, L.CW, L.CH);
      }
      c2.globalCompositeOperation = 'source-over';
      return;
    }
    if (opts.mode === 'fill' && opts.solid && L.mask && C.simple) {
      // a letra cheia por baixo, na cor mais escura do tema; guardada no
      // layout (só muda com a máscara ou a cor), não refeita a cada quadro
      const col = solidColor();
      if (!L.solidCv || L.solidColor !== col) {
        const solid = L.solidCv || document.createElement('canvas');
        solid.width = L.W;
        solid.height = L.H;
        const sx = solid.getContext('2d');
        sx.drawImage(L.mask.canvas, 0, 0);
        sx.globalCompositeOperation = 'source-in';
        sx.fillStyle = col;
        sx.fillRect(0, 0, L.W, L.H);
        L.solidCv = solid;
        L.solidColor = col;
      }
      c2.drawImage(L.solidCv, 0, 0);
    }
    drawOps(c2, C.bgOps);
    if (C.crisp) {
      // uma camada só, reaproveitada (tela cheia por quadro pesava na memória)
      if (!layerCv) layerCv = document.createElement('canvas');
      const layer = layerCv;
      if (layer.width !== (L.W | 0) || layer.height !== (L.H | 0)) {
        layer.width = L.W;
        layer.height = L.H;
      }
      const g = layer.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, L.W, L.H);
      drawOps(g, C.txtOps);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(L.mask.canvas, 0, 0);
      g.globalCompositeOperation = 'source-over';
      c2.drawImage(layer, 0, 0);
    } else drawOps(c2, C.txtOps);
    // a letra escolhida pra editar ganha uma moldura (só na tela)
    if (live && opts.editLetters && opts.selLetter != null && opts.selLetter >= 0) {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const it of C.txt) {
        if (it.cell.ch !== opts.selLetter || it.inst.row !== 0 || it.inst.first === false) continue;
        x0 = Math.min(x0, it.x - it.s / 2);
        y0 = Math.min(y0, it.y - it.s / 2);
        x1 = Math.max(x1, it.x + it.s / 2);
        y1 = Math.max(y1, it.y + it.s / 2);
      }
      if (x0 < x1) {
        const pad = Math.max(4, L.c * 0.4 || 6);
        c2.strokeStyle = (pal.ramp && pal.ramp[0]) || pal.colors[0];
        c2.lineWidth = Math.max(2, Math.round(Math.min(L.CW, L.CH) / 400));
        c2.setLineDash([c2.lineWidth * 4, c2.lineWidth * 3]);
        c2.strokeRect(x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2);
        c2.setLineDash([]);
      }
    }
    c2.setTransform(1, 0, 0, 1, 0, 0);
  }
  function solidColor() {
    const cs = opts.palette.colors;
    return cs.length > 1 ? [...cs].sort((a, b) => relativeLuminance(a) - relativeLuminance(b))[0] : opts.palette.ink;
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
    const rows = opts.repeat ? Math.max(1, opts.rows | 0) : 1;
    const sig = `${W}x${H}x${k}x${rows}`;
    if (layoutCache && layoutCache.sig === sig) return layoutCache;
    if (recLayout && recLayout.sig === sig) return recLayout;
    const L = build(W, H / rows, k);
    L.CW = W;
    L.CH = H;
    L.rowsN = rows;
    fillCellsForCrisp(L);
    decorate(L);
    L.sig = sig;
    if (rec && W === rec.canvas.width && H === rec.canvas.height) recLayout = L;
    else if (k === 1) layoutCache = L;
    return L;
  }

  function time() {
    return playing ? (performance.now() - t0) / 1000 : pausedAt;
  }
  function animating() {
    if (!opts) return false;
    return opts.motion !== 'none' || (opts.repeat && opts.marquee) || (opts.curveMove && (opts.curve || 'none') !== 'none');
  }
  function draw(t = time()) {
    if (!opts) return;
    // o mouse chega de leve
    mouse.x += (mouse.tx - mouse.x) * 0.25;
    mouse.y += (mouse.ty - mouse.y) * 0.25;
    mouse.amt += ((mouse.on ? 1 : 0) - mouse.amt) * 0.15;
    const now = performance.now();
    while (bursts.length && now - bursts[0].t > 3500) bursts.shift();
    const L = getLayout(canvas.width, canvas.height);
    paint(ctx, L, t, true);
  }
  function tick() {
    raf = 0;
    if (rec) recFrame();
    else draw();
    // mouse só conta com efeito ligado, e só enquanto ainda está chegando
    // (parado em cima, a tela não muda: o laço dorme)
    const settling = hoverOn() && (Math.abs(mouse.tx - mouse.x) > 0.5 || Math.abs(mouse.ty - mouse.y) > 0.5 || Math.abs((mouse.on ? 1 : 0) - mouse.amt) > 0.002);
    const moving = animating() || settling || bursts.length > 0;
    if (playing && (moving || rec)) raf = requestAnimationFrame(tick);
  }
  const hoverOn = () => !!opts && !!opts.hover && opts.hover !== 'off';
  function kick() {
    if (disposed) return;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  // ---------- API ----------
  function setOptions(o) {
    const prev = opts;
    opts = { ...o };
    const layoutKeys = ['text', 'font', 'weight', 'size', 'tracking', 'leading', 'align', 'mode', 'cell', 'glow', 'rings', 'ringDir', 'spacing', 'backdrop', 'bgPat', 'crisp', 'fontRev', 'repeat', 'rows', 'curve', 'knock'];
    const decoKeys = ['mix', 'turn', 'corners', 'colorBy', 'scale', 'seed', 'follow', 'palette', 'solid', 'letters', 'knock'];
    if (!prev || layoutKeys.some((k) => prev[k] !== opts[k])) layoutCache = recLayout = null;
    else if (decoKeys.some((k) => JSON.stringify(prev[k]) !== JSON.stringify(opts[k]))) {
      if (layoutCache) decorate(layoutCache);
      if (recLayout) decorate(recLayout);
    }
    // cor nova: os tons da paleta velha não voltam a ser usados
    if (prev && JSON.stringify(prev.palette) !== JSON.stringify(opts.palette)) tinted.clear();
    // ensureAtlas já redecora quando o atlas muda; aqui só redesenha
    ensureAtlas().then(kick);
    kick();
  }
  function invalidate() {
    layoutCache = recLayout = null;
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
    // sem efeito de mouse nada muda na tela: só guarda a posição
    if (hoverOn()) kick();
  }
  // clique: uma onda que sai dali
  function burst(x, y) {
    bursts.push({ x, y, t: performance.now() });
    if (bursts.length > 4) bursts.shift();
    if (!playing) start();
    kick();
  }
  // a letra debaixo do ponto (pixels do canvas), ou -1
  function letterAt(x, y) {
    let best = -1;
    let bd = Infinity;
    for (const it of lastItems) {
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bd && d < Math.max(it.s, it.cell.s) * 1.6) ((bd = d), (best = it.cell.ch));
    }
    return best;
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

  // size: [largura, altura] do arquivo
  async function exportPNG(size, { opaque = false } = {}) {
    await ensureAtlas();
    if (disposed) return null; // trocou de aba no meio
    const c = document.createElement('canvas');
    [c.width, c.height] = size;
    const k = Math.max(...size) / Math.max(canvas.width, canvas.height);
    const L = getLayout(c.width, c.height, k);
    const g = c.getContext('2d');
    if (!g) throw new Error('Canvas grande demais para gerar PNG');
    paint(g, L, time(), false, opaque);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  // SVG: as mesmas casas, cada uma com o desenho vetorial da forma. Na
  // Preenchida, o recorte é a letra de verdade (texto com a fonte embutida)
  async function exportSVG({ fontData = null } = {}) {
    await ensureAtlas();
    const W = canvas.width;
    const H = canvas.height;
    const L = getLayout(W, H);
    const t = time();
    const C = collect(L, opts.motion === 'none' ? 0 : phaseAt(t), phaseAt(t), false);
    const defs = opts.shapeDefs;
    const keys = atlas.keys;
    const masks = new Set();
    const r = (v) => Math.round(v * 100) / 100;
    const svgOps = (ops) =>
      ops
        .map((o) => {
          if (o.k === 'poly') return `<path d="M${o.pts.map((p) => `${r(p[0])} ${r(p[1])}`).join('L')}Z" fill="${o.color}" stroke="${o.color}" stroke-width="0.6"/>`;
          const key = keys[o.shape];
          const def = defs[key];
          if (!def) return '';
          if (def.maskId) masks.add(key);
          const deg = r((o.rot * 180) / Math.PI);
          return `<g transform="translate(${r(o.x)} ${r(o.y)})${deg ? ` rotate(${deg})` : ''}${o.fx < 0 ? ' scale(-1 1)' : ''} translate(${r(-o.s / 2)} ${r(-o.s / 2)})">${def.draw(r(o.s), o.color, 'tl')}</g>`;
        })
        .join('');
    let extraDefs = '';
    let body = '';
    const bgSvg = svgOps(C.bgOps);
    if (C.crisp) {
      const M = L.mask;
      const fam = fontData ? 'KataSvgFont' : opts.font;
      if (fontData) extraDefs += `<style>@font-face{font-family:"KataSvgFont";src:url(${fontData});font-weight:100 900;}</style>`;
      const tspans = M.placed.map((p) => `<tspan x="${r(p.x)}" y="${r(p.y)}">${esc(p.text)}</tspan>`).join('');
      extraDefs += `<text id="kt-text" font-family="${esc(familyCss(fam))}" font-weight="${opts.weight}" font-size="${r(M.px)}" letter-spacing="${r(M.track)}" xml:space="preserve">${tspans}</text>`;
      if (C.knock) {
        extraDefs += `<mask id="kt-knock"><rect width="${W}" height="${H}" fill="#fff"/><use href="#kt-text" fill="#000"/></mask>`;
        body = `<g mask="url(#kt-knock)">${bgSvg}</g>`;
      } else {
        extraDefs += `<clipPath id="kt-clip"><use href="#kt-text"/></clipPath>`;
        const solid = opts.solid ? `<use href="#kt-text" fill="${solidColor()}"/>` : '';
        body = `${solid}${bgSvg}<g clip-path="url(#kt-clip)">${svgOps(C.txtOps)}</g>`;
      }
    } else body = bgSvg + svgOps(C.txtOps);
    const maskDefs = [...masks]
      .map((k) => {
        const d = defs[k];
        return `<mask id="${d.maskId}" maskContentUnits="objectBoundingBox"><image href="${d.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></mask>`;
      })
      .join('');
    const allDefs = maskDefs + extraDefs;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${allDefs ? `<defs>${allDefs}</defs>` : ''}${opts.noBg ? '' : `<rect width="${W}" height="${H}" fill="${opts.palette.bg}"/>`}${body}</svg>`;
    return new Blob([svg], { type: 'image/svg+xml' });
  }

  function pickMime() {
    const list = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  function recFrame() {
    const t = (performance.now() - rec.start) / 1000;
    if (t >= rec.dur) {
      if (rec.recorder.state !== 'inactive') rec.recorder.stop();
      return;
    }
    const v = rec.canvas;
    paint(rec.ctx, getLayout(v.width, v.height, rec.k), rec.from + t, false, true);
    rec.track.requestFrame?.();
    // a prévia mostra o que está sendo gravado, inteiro (o formato pode ter
    // mudado no meio)
    const s = Math.min(canvas.width / v.width, canvas.height / v.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(v, (canvas.width - v.width * s) / 2, (canvas.height - v.height * s) / 2, v.width * s, v.height * s);
  }
  // size: [largura, altura] do vídeo, ou null = o tamanho da prévia. Grava num
  // canvas à parte: a prévia não muda de tamanho e redimensionar a janela no
  // meio não estraga o arquivo
  function recordLoop(onDone, size = null) {
    if (rec || !window.MediaRecorder) return onDone?.(null);
    const recCanvas = document.createElement('canvas');
    [recCanvas.width, recCanvas.height] = size || [canvas.width, canvas.height].map((v) => Math.max(2, Math.round(v / 2) * 2)); // H.264 exige par
    const recCtx = recCanvas.getContext('2d');
    const stream = recCanvas.captureStream(0);
    const mimeType = pickMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 16e6 } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const type = recorder.mimeType || mimeType || 'video/webm';
      // trocou de aba no meio: descarta o pedaço, não baixa nada
      const cancelled = rec?.cancelled;
      stream.getTracks().forEach((t) => t.stop());
      rec = null;
      recLayout = null;
      kick(); // a prévia volta ao vivo
      onDone?.(cancelled ? null : { blob: new Blob(chunks, { type }), mimeType: type });
    };
    // começa no zero do loop, pra o vídeo fechar certinho
    const per = LOOP_SEC / opts.speed;
    const now = time();
    // as casas crescem junto com o vídeo, pra ele sair igual à prévia
    const k = size ? Math.max(...size) / Math.max(canvas.width, canvas.height) : 1;
    rec = { recorder, canvas: recCanvas, ctx: recCtx, k, track: stream.getVideoTracks()[0], start: 0, dur: per, from: Math.ceil(now / per) * per };
    try {
      // monta as casas antes de contar o tempo: em 1080p isso demora um pouco
      getLayout(recCanvas.width, recCanvas.height, k);
      recorder.start();
    } catch (err) {
      console.error(err);
      stream.getTracks().forEach((t) => t.stop());
      rec = recLayout = null;
      return onDone?.(null);
    }
    rec.start = performance.now();
    recFrame();
    if (!playing) start();
    kick();
  }

  function dispose() {
    disposed = true;
    cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
    if (rec) {
      rec.cancelled = true;
      if (rec.recorder.state !== 'inactive') rec.recorder.stop();
    }
    // solta o que é grande (máscara, atlas, tons, camadas)
    layoutCache = recLayout = null;
    atlas = null;
    tinted.clear();
    lastItems = [];
    layerCv = null;
    canvas.width = canvas.height = 0;
  }

  return {
    setOptions,
    setSize,
    setPointer,
    burst,
    letterAt,
    invalidate,
    start,
    stop,
    renderAt: (t) => {
      if (!opts) return;
      paint(ctx, getLayout(canvas.width, canvas.height), t, true);
    },
    exportPNG,
    exportSVG,
    recordLoop,
    isRecording: () => !!rec,
    isAnimating: animating,
    dispose,
    _layout: () => layoutCache,
  };
}
