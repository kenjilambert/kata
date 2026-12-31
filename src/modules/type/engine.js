import { sized } from './textSize.js';
import { createSvgContext } from '../../core/svgContext.js';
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
//   encher      — cada linha cresce até a largura do quadro (pôster de letra)
//   trocar      — as formas de uma palavra viajam e montam a próxima (moves.js)
//   cair        — as formas caem, empilham no chão e voltam (moves.js)
import { createGlyph, isGlyph } from './glyph.js';
import { outlinePath } from '../../core/trace.js';
import { steadyRecorder, recNow } from '../../core/film.js';
import { buildAtlas, atlasKeys, ATLAS_CELL, ATLAS_GRID } from '../illusion/atlas.js';
import { formsKey } from '../../core/shapeForm.js';
import { GLYPH_W, GLYPH_H, MARK_TOP, MARK_BOTTOM, glyphFor } from './glyphs.js';
import { createFinish2D } from '../../core/finish.js';
import { relativeLuminance } from '../../core/color.js';
import { WAY_SEC, pairUp, wordDelay, localProgress, travel, dropPlan, fallLoop, bestWrap, autoWrap, rnd } from './moves.js';

const TAU = Math.PI * 2;
const LOOP_SEC = 6;
export const MAX_WORDS = 6;
// uma palavra (ou frase) por linha
export const parseWords = (s) => String(s || '').normalize('NFC').split('\n').map((w) => w.trim()).filter(Boolean).slice(0, MAX_WORDS);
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
  let cellNow = 0; // a casa que está valendo na tela
  let ringRoom = Infinity; // quantos anéis cabem dentro do traço da letra
  let lineSet = null; // as linhas da palavra que está sendo montada (trocar de palavra)
  let lastItems = []; // o que foi desenhado na tela (pra achar a letra clicada)
  const bursts = []; // ondas soltas pelo clique
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: false, amt: 0 };

  // ---------- formas ----------
  function ensureAtlas() {
    const keys = atlasKeys(opts.shapes, opts.shapeDefs);
    const sig = keys.join('|') + formsKey() + '|' + keys.map((k) => opts.shapeDefs[k]?.maskDataUrl?.length || 0).join(',');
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
  // repetindo (ou no arco e na roda), a palavra vira uma linha só
  const oneLine = () => opts.repeat || opts.curve === 'circle' || opts.curve === 'arc';
  function lines() {
    // NFC: acento colado vindo de PDF/Mac (A + ~) vira uma letra só (Ã)
    const ls = lineSet || String(opts.text || '').normalize('NFC').replace(/\r/g, '').split('\n');
    if (oneLine()) return [ls.map((l) => l.trim()).filter(Boolean).join(' ') + (opts.curve === 'circle' && !opts.repeat ? ' ' : '')];
    // enchendo a largura, linha vazia não ocupa lugar
    if (opts.fit) {
      const f = ls.filter((l) => l.trim());
      return f.length ? f : [''];
    }
    return ls.length ? ls : [''];
  }

  // encher a largura: a margem do bloco e o vão entre as linhas
  function fitBox(W, H, n) {
    const z = opts.size / 100;
    const gap = n > 1 ? H * 0.035 * z * ((opts.leading - 70) / 30) : 0;
    // com curva, sobra o espaço que ela vai ocupar
    const wave = opts.curve === 'wave' ? H * 0.2 * (opts.fitBend / 100) : 0;
    const lean = opts.curve === 'skew' ? H * 0.65 * (opts.fitBend / 100) : 0;
    return { w: Math.max(W * 0.3, W * 0.93 - lean) * z, h: (H * 0.93 - wave) * z, gap: Math.min(gap, (H * 0.4 * z) / Math.max(1, n - 1)) };
  }
  const FIT_MAX = 3.4; // o quanto a letra pode esticar pra cima
  const FIT_MIN = 0.45; // e achatar
  // alturas naturais das linhas (já na largura toda) → quanto esticar, e o teto
  // de altura das que não cabem nem achatadas (uma letra fina sozinha)
  function fitStretch(hs, room) {
    const sum = hs.reduce((a, b) => a + b, 0) || 1;
    const k = room / sum;
    if (k >= FIT_MIN) return { k: Math.min(FIT_MAX, k), cap: Infinity };
    let lo = 0;
    let hi = Math.max(...hs);
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (hs.reduce((a, b) => a + Math.min(b, m), 0) * FIT_MIN > room) hi = m;
      else lo = m;
    }
    return { k: FIT_MIN, cap: lo };
  }
  // frase da troca de palavra: quebra onde ela fica maior no quadro
  function wrapWord(word, W, H) {
    if (oneLine()) return [word];
    const icons = opts.mode === 'icons';
    const gapX = Math.max(0, Math.round(1 + opts.tracking / 100));
    const m = document.createElement('canvas').getContext('2d');
    m.font = fontString(opts.weight, 100, opts.font);
    const wide = (l) => {
      const n = [...l].length;
      return icons ? n * (GLYPH_W + gapX) - gapX : m.measureText(l).width + (n - 1) * opts.tracking * 0.1;
    };
    const tall = icons ? GLYPH_H : 72;
    return bestWrap(word, (ls) => {
      const ws = ls.map((l) => Math.max(1, wide(l)));
      if (!opts.fit) return Math.min(W / Math.max(...ws), H / (ls.length * tall * 1.35));
      const b = fitBox(W, H, ls.length);
      const k = (b.h - b.gap * (ls.length - 1)) / ws.reduce((a, w) => a + (b.w / w) * tall, 0);
      return -Math.abs(Math.log(k / 1.15));
    });
  }

  // texto numa linha só, sem quebra da pessoa: quebra onde a letra fica maior.
  // O espaço do fim da linha fica, pra letra a letra não trocar de número
  function wrapText(W, H) {
    const text = String(opts.text || '').normalize('NFC').replace(/\r/g, '');
    if (!opts.wrap || lineSet || oneLine() || text.includes('\n') || !text.trim()) return null;
    const icons = opts.mode === 'icons';
    const gapX = Math.max(0, Math.round(1 + opts.tracking / 100));
    const m = document.createElement('canvas').getContext('2d');
    m.font = fontString(opts.weight, 100, opts.font);
    const lead = opts.leading / 100;
    return autoWrap(
      text,
      (l) => { const n = [...l].length; return Math.max(1, icons ? n * (GLYPH_W + gapX) - gapX : m.measureText(l).width + (n - 1) * opts.tracking * 0.1); },
      (w, n) => (icons ? Math.min(W / w, H / (n * (GLYPH_H + 3))) : Math.min((W * 88) / w, (H * 0.88) / (n * lead - (lead - 1))))
    );
  }
  const bare = (l) => (lineSet ? l.trimEnd() : l);

  // escreve o texto numa máscara; devolve alfa + onde cada letra caiu
  // repetindo: o tamanho da letra pela altura da fileira, e a largura do
  // ladrilho = a palavra + um respiro (a fileira emenda sem costura)
  let side = 0; // o lado menor da peça inteira, não da fileira
  const N_EM = 10; // letra de ícones: 7 casas de altura, com o corpo por volta de 10
  function tileFit(H) {
    const m = document.createElement('canvas').getContext('2d');
    m.font = fontString(opts.weight, 100, opts.font);
    const l = lines()[0];
    const fm = m.measureText('Hg');
    const hh = (fm.fontBoundingBoxAscent ?? 80) + (fm.fontBoundingBoxDescent ?? 20);
    let px = Math.max(4, sized(opts, ((H * 0.92) / hh) * 100, side || H));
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
    if (opts.fit) return fitMask(m, x, ls, W, H, blurPx, grow);
    const lead = opts.leading / 100;
    const trackK = opts.tracking / 1000;
    const padX = force ? force.padX : W * 0.06;
    const padY = H * 0.06;
    // tamanho: 100% = o maior que cabe na largura e na altura
    x.font = fontString(opts.weight, 100, opts.font);
    const widest = Math.max(1, ...ls.map(bare).map((l) => x.measureText(l).width + Math.max(0, [...l].length - 1) * trackK * 100));
    let px = force ? force.px : sized(opts, Math.min(((W - padX * 2) / widest) * 100, (H - padY * 2) / (ls.length * lead - (lead - 1))), Math.min(W, H));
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
      const w = x.measureText(bare(line)).width + Math.max(0, [...bare(line)].length - 1) * track;
      let sx = force ? padX : opts.align === 'left' ? padX : opts.align === 'right' ? W - padX - w : (W - w) / 2;
      const row = [];
      // na troca com fileiras, a palavra curta se repete dentro do ladrilho
      const copies = force?.copies || 1;
      for (let cp = 0; cp < copies; cp++) {
        const at = sx + (cp * W) / copies;
        let pre = '';
        glyphs.forEach((ch, ci) => {
          // com o kern do par anterior (o <text> do SVG kerna igual)
          const cw = x.measureText(ch).width;
          const cx = at + x.measureText(pre + ch).width - cw + ci * track;
          x.fillText(ch, cx, y0 + li * lineH);
          if (grow > 0) {
            x.lineWidth = grow;
            x.lineJoin = 'round';
            x.strokeStyle = '#fff';
            x.strokeText(ch, cx, y0 + li * lineH);
          }
          row.push({ x0: cx, x1: cx + cw, idx: gi + ci });
          pre += ch;
        });
      }
      gi += glyphs.length;
      chars.push({ y0: y0 + li * lineH - asc, y1: y0 + li * lineH + desc, row, line: li });
      placed.push({ text: line, x: sx, y: y0 + li * lineH });
    });
    const a = x.getImageData(0, 0, W, H).data;
    return { a, chars, total: gi, canvas: m, px, track, placed };
  }
  // Encher a largura: cada linha no tamanho em que a tinta dela ocupa a largura
  // toda, e o bloco esticado (ou achatado) pra ocupar a altura
  function fitMask(m, x, ls, W, H, blurPx, grow) {
    const trackK = opts.tracking / 1000;
    x.font = fontString(opts.weight, 100, opts.font);
    x.textBaseline = 'alphabetic';
    x.fillStyle = x.strokeStyle = '#fff';
    x.lineJoin = 'round';
    const box = fitBox(W, H, ls.length);
    const ink = ls.map((line) => {
      const l = line.trimEnd();
      const f = x.measureText(l || ' ');
      const left = -(f.actualBoundingBoxLeft || 0);
      const right = (f.actualBoundingBoxRight || 1) + Math.max(0, [...l].length - 1) * trackK * 100;
      const asc = f.actualBoundingBoxAscent || 1;
      return { left, w: Math.max(1, right - left), asc, h: Math.max(1, asc + (f.actualBoundingBoxDescent || 0)) };
    });
    const nat = ink.map((q) => (box.w / q.w) * q.h);
    const { k, cap } = fitStretch(nat, box.h - box.gap * (ls.length - 1));
    const hs = nat.map((h) => Math.min(h, cap) * k);
    let y = (H - hs.reduce((a, b) => a + b, 0) - box.gap * (ls.length - 1)) / 2;
    const chars = [];
    const placed = [];
    let gi = 0;
    if (blurPx > 0) x.filter = `blur(${blurPx}px)`;
    ls.forEach((line, li) => {
      const q = ink[li];
      const px = (Math.min(nat[li], cap) / q.h) * 100;
      const track = trackK * px;
      const sx = (W - (q.w * px) / 100) / 2 - (q.left * px) / 100;
      const base = y + (q.asc * px * k) / 100;
      x.font = fontString(opts.weight, px, opts.font);
      x.setTransform(1, 0, 0, k, 0, base);
      const row = [];
      let pre = '';
      [...line].forEach((ch, ci) => {
        const cw = x.measureText(ch).width;
        const cx = sx + x.measureText(pre + ch).width - cw + ci * track;
        x.fillText(ch, cx, 0);
        if (grow > 0) {
          x.lineWidth = grow;
          x.strokeText(ch, cx, 0);
        }
        row.push({ x0: cx, x1: cx + cw, idx: gi++ });
        pre += ch;
      });
      x.setTransform(1, 0, 0, 1, 0, 0);
      chars.push({ y0: y, y1: y + hs[li], row, line: li });
      placed.push({ text: line, x: sx, y: base, px, track, k });
      y += hs[li] + box.gap;
    });
    return { a: x.getImageData(0, 0, W, H).data, chars, total: gi, canvas: m, px: placed[0].px, track: placed[0].track, placed };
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

  // onde o texto começa, em pixels (esquerda e topo)
  function corner(M, Wi, Hi) {
    let x0 = Wi;
    let y0 = Hi;
    for (let y = 0; y < Hi; y++)
      for (let x = 0; x < x0 || (y0 === Hi && x < Wi); x++)
        if (M.a[(y * Wi + x) * 4 + 3] > 127) {
          if (x < x0) x0 = x;
          if (y < y0) y0 = y;
          break;
        }
    return y0 < Hi ? [x0, y0] : null;
  }

  // monta a lista de casas pro tamanho W×H (k = escala, pra exportar grande)
  // share: o que as palavras da troca dividem (casa, ladrilho), ver buildWords
  function build(W, H, k = 1, share = null) {
    const mode = opts.mode;
    const bgOn = bgPattern() !== 'none';
    const out = { W, H, k, cells: [], mask: null, c: 0, totalChars: 1, lines: 1 };
    if (mode === 'icons') return opts.fit ? buildIconsFit(out, bgOn) : buildIcons(out, bgOn, share);
    // ninguém escolheu o tamanho da casa: texto comprido usa casa menor, pra ler
    let own = opts.cell * k;
    if (opts.cellAuto && !share && !oneLine()) {
      // kana, kanji e minúscula têm traço mais junto: pedem mais casas
      const all = lines().join('');
      const fits = wordCell(W, H, null, /[\u3040-\u30ff\u3400-\u9fff]/.test(all) ? 15 : /\p{Ll}/u.test(all) ? 12 : opts.big ? 10.77 : 8);
      // big: a letra tem sempre o mesmo tanto de peças, da tela do celular ao monitor grande
      if (opts.big || own > fits) own = Math.max(2 * k, fits);
    }
    let c = Math.max(3, Math.min(own, share?.cell || Infinity));
    if (k === 1 && !share) cellNow = c;
    out.c = c;
    const blur = mode === 'tone' ? (opts.glow / 100) * c * 1.3 : 0;
    let force = null;
    if (opts.repeat) {
      force = share?.px ? share : tileFit(H);
      W = out.W = force.W;
    }
    let M = textMask(Math.round(W), Math.round(H), blur, 0, force);
    out.mask = M;
    if (mode === 'outline' && opts.ringDir !== 'out') {
      // tamanho automático: a forma encolhe até caberem os anéis pedidos dentro do traço
      const half = strokeWidth(M, Math.round(W), Math.round(H)) / 2;
      if (opts.cellAuto && !share && opts.rings > 1 && Number.isFinite(half)) c = out.c = Math.min(c, Math.max(3, half / (opts.rings - 0.4)));
      if (k === 1 && !share) ((cellNow = c), (ringRoom = Math.max(1, Math.floor(half / c + 0.6))));
    } else if (k === 1 && !share) ringRoom = Infinity;
    out.totalChars = Math.max(1, M.total);
    out.lines = M.chars.length;
    let cols = Math.ceil(W / c);
    let rows = Math.ceil(H / c);
    let ox = (W - cols * c) / 2;
    let oy = (H - rows * c) / 2;
    // o encaixe da grade na primeira letra é o do desenho aprovado (KA/TA): haste de
    // duas casas, pontas redondas e pé do A inteiro, em qualquer tamanho de tela
    const from = opts.big && opts.cellAuto && !share && !oneLine() ? corner(M, Math.round(W), Math.round(H)) : null;
    if (from) {
      const wrap = (v) => (((v % c) + c) % c) - c;
      const x0 = from[0] + 0.17 * c;
      const y0 = from[1] - 0.44 * c;
      ox = wrap(x0);
      oy = wrap(y0);
      // e o sorteio conta a partir da letra, não da tela: KA/TA sai sempre com as
      // mesmas formas e cores
      out.di = 20 - Math.round((x0 - ox) / c);
      out.dj = 4 - Math.round((y0 - oy) / c);
      cols = Math.ceil((W - ox) / c);
      rows = Math.ceil((H - oy) / c);
    }
    const Wi = Math.round(W);
    const Hi = Math.round(H);
    const SS = opts.big && opts.cellAuto ? 10 : 4; // no encaixe da abertura, meia casa de erro muda a ponta da letra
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
  // a grade da palavra em casas: colunas e fileiras de cada linha
  function iconGrid() {
    const ls = lines().map((l) => [...l]);
    const gs = ls.map((l) => l.map((ch) => glyphFor(ch)));
    const gapX = Math.max(0, Math.round(1 + opts.tracking / 100));
    const gapY = Math.max(1, Math.round(2 * (opts.leading / 100)));
    const lineCols = lines().map((l) => Math.max(1, [...bare(l)].length * (GLYPH_W + gapX) - gapX));
    const tops = gs.map((l) => (l.some((g) => g.top) ? MARK_TOP : 0));
    const bots = gs.map((l) => (l.some((g) => g.bottom) ? MARK_BOTTOM : 0));
    const lineY = [];
    let yy = 0;
    gs.forEach((_, li) => {
      lineY.push(yy + tops[li]);
      yy += tops[li] + GLYPH_H + bots[li] + gapY;
    });
    return { ls, gs, gapX, lineCols, lineY, cols: Math.max(...lineCols), rows: yy - gapY };
  }
  function buildIcons(out, bgOn, share) {
    let { W } = out;
    const { H } = out;
    const grd = iconGrid();
    const { ls, gs, gapX, lineCols, lineY, rows } = grd;
    const word = grd.cols; // colunas da palavra (na troca, o ladrilho é maior)
    const cols = share?.tile ? share.tile - 2 : word;
    const copies = share?.tile ? Math.max(1, Math.floor(share.tile / (word + 2))) : 1;
    let c;
    if (opts.repeat) {
      // fileira: a letra pela altura, e o ladrilho = a palavra + 2 casas de respiro
      c = share?.c || Math.max(2, sized(opts, (H * 0.9) / rows, side || H, N_EM));
      W = out.W = Math.ceil((cols + 2) * c);
    } else if (share?.c) c = share.c;
    else c = Math.max(2, sized(opts, Math.min((W * 0.88) / cols, (H * 0.88) / rows), side || Math.min(W, H), N_EM));
    out.c = c;
    out.lines = ls.length;
    const grid = new Uint8Array(cols * rows);
    const meta = [];
    let first = 0; // índice da primeira letra da linha
    const put = (gx, gy, ch, li) => {
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return;
      grid[gy * cols + gx] = 1;
      meta[gy * cols + gx] = { ch, line: li };
    };
    gs.forEach((line, li) => {
      const off = opts.align === 'left' ? 0 : opts.align === 'right' ? word - lineCols[li] : Math.floor((word - lineCols[li]) / 2);
      for (let cp = 0; cp < copies; cp++) line.forEach((g, ci) => {
        const gi = first + ci;
        const x0 = off + Math.floor((cp * (cols + 2)) / copies) + ci * (GLYPH_W + gapX);
        const y0 = lineY[li];
        for (let y = 0; y < GLYPH_H; y++) for (let x = 0; x < GLYPH_W; x++) if (g.rows[y][x] === '#') put(x0 + x, y0 + y, gi, li);
        if (g.top) for (let y = 0; y < 2; y++) for (let x = 0; x < GLYPH_W; x++) if (g.top[y][x] === '#') put(x0 + x, y0 - MARK_TOP + y, gi, li);
        if (g.bottom) for (let y = 0; y < 2; y++) for (let x = 0; x < GLYPH_W; x++) if (g.bottom[y][x] === '#') put(x0 + x, y0 + GLYPH_H + y, gi, li);
      });
      first += line.length;
    });
    out.totalChars = Math.max(1, first);
    let ox = (W - cols * c) / 2;
    let oy = (H - rows * c) / 2;
    // trocando de palavra com fundo, todas caem na mesma grade
    if (share?.snap) {
      ox = W / 2 - Math.round((W / 2 - ox) / c) * c;
      oy = H / 2 - Math.round((H / 2 - oy) / c) * c;
    }
    const on = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && grid[j * cols + i] === 1;
    // o fundo também em casas do mesmo tamanho, pra cobrir a tela toda
    const bi0 = -Math.ceil(ox / c);
    const bj0 = -Math.ceil(oy / c);
    const bi1 = Math.ceil((W - ox) / c);
    const bj1 = Math.ceil((H - oy) / c);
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

  // Só ícones enchendo a largura: cada linha com a casa do tamanho que faz ela
  // ocupar o quadro, e a letra ganha fileiras (ou colunas) pra encher a altura.
  // As casas continuam quadradas e o traço continua com uma casa.
  function buildIconsFit(out, bgOn) {
    const { W, H } = out;
    const { ls, gs, gapX } = iconGrid();
    const box = fitBox(W, H, gs.length);
    const marks = gs.map((l) => [l.some((g) => g.top) ? MARK_TOP : 0, l.some((g) => g.bottom) ? MARK_BOTTOM : 0]);
    const natCols = lines().map((l) => Math.max(1, [...bare(l)].length * (GLYPH_W + gapX) - gapX));
    const nat = gs.map((_, li) => (box.w / natCols[li]) * (GLYPH_H + marks[li][0] + marks[li][1]));
    const { k, cap } = fitStretch(nat, box.h - box.gap * (gs.length - 1));
    // quais fileiras (ou colunas) repetir: as que não são barra da letra
    const longRun = (cells) => cells.join('').split('.').some((r) => r.length >= 3);
    const spread = (n, want, isBar) => {
      const all = Array.from({ length: n }, (_, i) => i);
      const free = all.filter((i) => !isBar(i));
      // do meio pra fora: a sobra não entorta a letra
      const pool = (free.length ? free : all).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2));
      const times = all.map(() => 1);
      for (let e = 0; e < want - n; e++) times[pool[e % pool.length]]++;
      return all.flatMap((i) => Array(times[i]).fill(i));
    };
    const rowsOf = gs.map((l, li) => {
      const natH = Math.min(nat[li], cap) * k;
      const mk = marks[li][0] + marks[li][1];
      let c = (box.w / natCols[li]) * Math.min(1, k);
      if (Math.min(nat[li], cap) < nat[li]) c = natH / (GLYPH_H + mk);
      const rows = Math.max(GLYPH_H, Math.round(natH / c) - mk);
      const cols = Math.max(natCols[li], Math.min(l.length * 15 + (l.length - 1) * gapX, Math.floor(box.w / c + 0.01)));
      return { c, rows, cols, mk, h: (rows + mk) * c };
    });
    let y = (H - rowsOf.reduce((a, r) => a + r.h, 0) - box.gap * (gs.length - 1)) / 2;
    const keys = new Set();
    let first = 0;
    gs.forEach((l, li) => {
      const { c, rows, cols, h } = rowsOf[li];
      const x0 = (W - cols * c) / 2;
      const room = cols - gapX * Math.max(0, l.length - 1);
      const J = li * 1024;
      const put = (gx, gy, ch) => {
        const key = (J + gy) * 4096 + gx;
        if (keys.has(key)) return;
        keys.add(key);
        out.cells.push({ i: gx, j: J + gy, x: x0 + (gx + 0.5) * c, y: y + (gy + 0.5) * c, s: c, rot: 0, shape: 0, tone: 1, ring: 0, ch, line: li, bg: false });
      };
      let gx = 0;
      l.forEach((g, ci) => {
        const w = Math.max(GLYPH_W, Math.floor(((ci + 1) * room) / l.length) - Math.floor((ci * room) / l.length));
        const rm = spread(GLYPH_H, rows, (r) => longRun([...g.rows[r]]));
        const cm = spread(GLYPH_W, w, (q) => longRun(g.rows.map((r) => r[q])));
        rm.forEach((r, yy) => cm.forEach((q, xx) => g.rows[r][q] === '#' && put(gx + xx, marks[li][0] + yy, first + ci)));
        const off = Math.floor((w - GLYPH_W) / 2);
        for (let r = 0; r < 2; r++)
          for (let q = 0; q < GLYPH_W; q++) {
            if (g.top?.[r][q] === '#') put(gx + off + q, r, first + ci);
            if (g.bottom?.[r][q] === '#') put(gx + off + q, marks[li][0] + rows + r, first + ci);
          }
        gx += w + gapX;
      });
      first += ls[li].length;
      y += h + box.gap;
    });
    out.totalChars = Math.max(1, first);
    out.lines = gs.length;
    out.c = Math.min(...rowsOf.map((r) => r.c));
    out.on = (i, j) => i >= 0 && keys.has(j * 4096 + i);
    if (bgOn) {
      // o fundo numa grade só dele, sempre a mesma: falta onde tem letra
      const c = Math.max(W, H) / 30;
      const n = Math.ceil(W / 2 / c);
      const m = Math.ceil(H / 2 / c);
      const hit = new Set();
      for (const q of out.cells) {
        const a = (v) => Math.ceil(v / c - 0.5);
        for (let j = a(q.y - q.s / 2 - H / 2); (j + 0.5) * c <= q.y + q.s / 2 - H / 2; j++) for (let i = a(q.x - q.s / 2 - W / 2); (i + 0.5) * c <= q.x + q.s / 2 - W / 2; i++) hit.add(j * 4096 + i);
      }
      for (let j = -m; j < m; j++)
        for (let i = -n; i < n; i++) {
          if (hit.has(j * 4096 + i)) continue;
          out.cells.push({ i, j, x: W / 2 + (i + 0.5) * c, y: H / 2 + (j + 0.5) * c, s: c, rot: 0, shape: 0, tone: 0, ring: 0, ch: 0, line: 0, bg: true });
        }
    }
    return out;
  }

  // ---------- trocar de palavra ----------
  // a maior casa em que a palavra ainda se lê (9 casas de altura por letra):
  // na mesma lista tem palavra curta e comprida, e a comprida virava borrão
  function wordCell(W, H, fit, many = 9) {
    const N = many;
    if (fit) return (fit.px * 0.7) / N;
    const x = document.createElement('canvas').getContext('2d');
    x.font = fontString(opts.weight, 100, opts.font);
    const ls = lines();
    const wide = ls.map(bare).map((l) => Math.max(1, x.measureText(l).width + Math.max(0, [...l].length - 1) * opts.tracking * 0.1));
    if (opts.fit) {
      const box = fitBox(W, H, ls.length);
      const nat = wide.map((w) => (box.w / w) * 72);
      const { k, cap } = fitStretch(nat, box.h - box.gap * (ls.length - 1));
      const perLetter = Math.min(...ls.map((l, i) => (Math.min(1, cap / nat[i]) * box.w) / Math.max(1, [...l].length)));
      return Math.min((Math.min(...nat, cap) * k) / N, perLetter / 6);
    }
    const lead = opts.leading / 100;
    const px = opts.px > 0 ? (opts.px * Math.min(W, H)) / 1080 : Math.min((W * 88) / Math.max(...wide), (H * 0.88) / (ls.length * lead - (lead - 1))) * (opts.size / 100);
    return (px * 0.7) / N;
  }
  // Uma casa por palavra da lista. only: quais montar (exportando grande, só as
  // duas que aparecem). Repetindo, todas usam o mesmo ladrilho, com a palavra
  // curta repetida dentro, pra fileira de uma virar a da outra.
  function buildWords(W, H, k, only) {
    const list = parseWords(opts.wordList);
    const icons = opts.mode === 'icons';
    const bgOn = bgPattern() !== 'none';
    const shares = list.map(() => null);
    const each = (fn) =>
      list.map((w, i) => {
        lineSet = wrapWord(w, W, H);
        try {
          return fn(i);
        } finally {
          lineSet = null;
        }
      });
    if (opts.repeat) {
      const fits = each(() => (icons ? iconGrid() : tileFit(H)));
      const wide = fits.map((f) => (icons ? f.cols + 2 : f.W));
      const big = Math.max(...wide);
      // ladrilho em que sobra menos vazio (1 a 3 vezes a palavra mais larga)
      let tile = big;
      let waste = Infinity;
      for (let q = 1; q <= 3; q++) {
        const P = big * q;
        if (!icons && P > 30000) break;
        const v = wide.reduce((a, w) => a + 1 - (Math.floor(P / w + 1e-6) * w) / P, 0) + q * 0.05;
        if (v < waste) ((waste = v), (tile = P));
      }
      const c = icons ? Math.max(2, sized(opts, (H * 0.9) / Math.max(...fits.map((f) => f.rows)), side || H, N_EM)) : 0;
      fits.forEach((f, i) => (shares[i] = icons ? { tile, c } : { px: f.px, padX: f.padX, W: tile, copies: Math.max(1, Math.floor(tile / f.W + 1e-6)) }));
    } else if (icons && bgOn && !opts.fit) {
      const gr = each(() => iconGrid());
      const c = Math.max(2, sized(opts, Math.min(...gr.map((g) => Math.min((W * 0.88) / g.cols, (H * 0.88) / g.rows))), side || Math.min(W, H), N_EM));
      shares.fill({ c, snap: true });
    }
    if (opts.mode === 'pixel' || opts.mode === 'fill') {
      const cs = each((i) => wordCell(W, H, shares[i]));
      // com fundo, a grade é uma só pra todas
      const low = Math.min(...cs);
      cs.forEach((c, i) => (shares[i] = { ...shares[i], cell: bgOn ? low : c }));
    }
    return each((i) => {
      if (only && !only.includes(i)) return null;
      const L = build(W, H, k, shares[i]);
      if (L.mask) L.mask = null; // só a borda exata usa: aqui é só peso
      L.word = i;
      return L;
    });
  }
  // a palavra de cada vez: fica parada, viaja, fica parada...
  function wordTiming() {
    const n = opts?.wordsOn ? parseWords(opts.wordList).length : 0;
    if (n < 2) return null;
    const hold = opts.wordHold;
    const move = (WAY_SEC[opts.wordWay] || 1.6) / opts.speed;
    return { n, hold, move, one: hold + move, all: n * (hold + move) };
  }
  function wordAt(t) {
    const T = wordTiming();
    if (!T) return { w: 0, next: 0, p: 0 };
    // o zero da volta é no meio da 1ª parada: o vídeo começa e termina com a
    // palavra quieta, e a emenda não aparece
    const s = (((t + T.hold / 2) % T.all) + T.all) % T.all;
    const w = Math.min(T.n - 1, Math.floor(s / T.one));
    const q = s - w * T.one;
    return { w, next: (w + 1) % T.n, p: q <= T.hold ? 0 : Math.min(1, (q - T.hold) / T.move) };
  }
  // quem vira quem, da palavra w pra seguinte (só depende das casas)
  function wordTrans(L, w, next) {
    const F = L.flow;
    if (F.trans[w]) return F.trans[w];
    const side = (Lw) => {
      const cells = Lw.cells.filter((c) => !c.bg);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of cells) {
        x0 = Math.min(x0, c.x);
        x1 = Math.max(x1, c.x);
        y0 = Math.min(y0, c.y);
        y1 = Math.max(y1, c.y);
      }
      if (opts.repeat) ((x0 = 0), (x1 = Lw.W));
      const r = (v, a, b) => Math.round(((v - a) / Math.max(1e-6, b - a)) * 2000) / 2000;
      return { cells, w: x1 - x0, h: y1 - y0, pts: cells.map((c) => ({ x: b1(r(c.x, x0, x1)), y: b1(r(c.y, y0, y1)) })) };
    };
    const b1 = (v) => (Number.isFinite(v) ? v : 0.5);
    const A = side(F.Ls[w]);
    const B = side(F.Ls[next]);
    const pairs = pairUp(A.pts, B.pts, (A.w + B.w) / Math.max(1e-6, A.h + B.h));
    for (const q of pairs) {
      q.ia = q.a;
      q.ib = q.b;
      q.a = A.cells[q.ia];
      q.b = B.cells[q.ib];
      // sorteio pelo número da casa (não da ordem): a tela e o PNG saem iguais
      const own = q.kind === 'in' ? q.b : q.a;
      q.h = rnd((own.i + 512) * 8192 + own.j, 5);
      q.h2 = rnd((own.i + 512) * 8192 + own.j, 6);
    }
    // desenha na ordem da palavra velha e, da metade em diante, na da nova:
    // forma por cima de forma não troca de lugar quando para
    const order = (k) => [...pairs].sort((p, q) => p[k] - q[k]);
    return (F.trans[w] = { a: order('ia'), b: order('ib') });
  }
  // o fundo de todas as palavras junto: cada casa sabe em quais ela aparece
  function wordBackdrop(L) {
    const F = L.flow;
    if (F.bg) return F.bg;
    const merge = opts.repeat || ['none', 'wave'].includes(opts.curve || 'none');
    const map = new Map();
    let ref = null;
    F.Ls.forEach((Lw, w) => {
      if (!Lw) return;
      for (const cell of Lw.cells) {
        if (!cell.bg) continue;
        ref ||= cell;
        const key = `${Math.round((cell.x - ref.x) / cell.s)},${Math.round((cell.y - ref.y) / cell.s)}${merge ? '' : ',' + w}`;
        let e = map.get(key);
        if (!e) map.set(key, (e = { cell, L: Lw, on: [], d: 0.8 * (cell.x / Lw.W) + 0.2 * rnd(map.size, 8) }));
        e.on[w] = 1;
      }
    });
    return (F.bg = [...map.values()]);
  }

  // escolhe forma, giro, cor e tamanho de cada casa (sem tempo)
  function decorate(L) {
    if (!L.flow) return decorateOne(L);
    for (const Lw of L.flow.Ls) if (Lw) decorateOne(Lw);
  }
  function decorateOne(L) {
    if (!atlas || !opts) return;
    L.fall = null; // a pilha depende do tamanho de cada forma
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
    const cen = (L.cen = new Map());
    L.parts = null;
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
      const h = hash(i + (L.di || 0), j + (L.dj || 0), seed);
      const h2 = hash(j + (L.dj || 0), i + (L.di || 0), seed + 7);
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
      else if (opts.colorBy === 'line') ci = (opts.wordsOn ? L.word || 0 : cell.line) % colors.length; // trocando: uma cor por palavra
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
      if (opts.repeat) {
        // fileiras viram anéis: de dentro pra fora, até encher o quadro
        const s = (TAU * R * fill) / tw;
        const r = R * Math.exp((-v * s) / R);
        const th = (u * s) / R + an;
        return { x: W / 2 + r * Math.sin(th), y: H / 2 - r * Math.cos(th), rot: th, sc: (s * r) / R };
      }
      const s = Math.min((TAU * R * fill) / tw, (R * (0.45 + 0.6 * amt)) / th0);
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

  // ---------- fatias: o texto cortado em tiras, cada uma pra um lado ----------
  // as formas andam inteiras (o corte segue a grade), então sai igual no SVG
  const slicing = () => opts.sliceN > 1 && opts.slice > 0;
  function sliced(x, y, L, pm) {
    const n = opts.sliceN || 8;
    const up = opts.sliceDir === 'v';
    const band = Math.floor(((up ? x / L.CW : y / L.CH) * n));
    const r = hash(band, 5, opts.seed || 1) * 2 - 1;
    // vizinhas nunca vão pro mesmo lado: senão duas tiras viram uma
    const side = (band & 1 ? 1 : -1) * (0.35 + 0.65 * Math.abs(r));
    const k = opts.sliceMove ? Math.sin(pm * TAU + r * 1.4) : 1;
    const d = side * k * (opts.slice / 100) * (up ? L.CH : L.CW) * 0.45;
    return up ? [x, y + d] : [x + d, y];
  }

  // ---------- movimento ----------
  function frame(cell, L, inst, ph, pm, live) {
    const f = place(cell, L, inst, ph, pm);
    return f && live ? withMouse(f, cell, L) : f;
  }
  // onde a casa está, sem o mouse
  function place(cell, L, inst, ph, pm) {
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
    const cv = cell.flat ? { x, y, rot: 0, sc: 1 } : curveAt(x, y, pm, L);
    if (!cv) return null;
    x = cv.x;
    y = cv.y;
    rot += cv.rot;
    sc *= cv.sc;
    if (slicing() && !cell.flat) {
      const all = bgPattern() === 'full' && opts.knock; // vazado: o padrão todo anda, e o buraco vai junto
      if (!cell.bg || all) [x, y] = sliced(x, y, L, pm);
      if (all) ((x = ((x % L.CW) + L.CW) % L.CW), (y = ((y % L.CH) + L.CH) % L.CH));
    }
    return { x, y, rot, sc, fx: inst.flip ? -1 : 1 };
  }
  function withMouse(f, cell, L) {
    let { x, y, rot, sc } = f;
    const c = cell.s;
    {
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
    return { x, y, rot, sc, fx: f.fx };
  }

  // ---------- desenho ----------
  // quanto dura a volta inteira, em segundos
  const period = () => wordTiming()?.all || LOOP_SEC / (opts?.speed || 1);
  // trocando de palavra, o resto do movimento dá voltas inteiras dentro da
  // volta das palavras: tudo emenda junto
  function phaseAt(t) {
    const P = period();
    const laps = Math.max(1, Math.round((P * opts.speed) / LOOP_SEC));
    return ((((t / P) * laps) % 1) + 1) % 1;
  }
  // com o texto em curva o fundo fica reto, no quadro todo, e a letra abre o lugar dela
  const flatBg = () => bgPattern() !== 'none' && (opts.curve || 'none') !== 'none' && !opts.repeat && !opts.wordsOn;
  function levelBg(L) {
    if (!flatBg()) return;
    const c = L.c || L.cells[0]?.s || opts.cell;
    const cols = Math.ceil(L.W / c) + 1;
    const rows = Math.ceil(L.H / c) + 1;
    const ox = (L.W - cols * c) / 2;
    const oy = (L.H - rows * c) / 2;
    L.cells = L.cells.filter((cell) => !cell.bg);
    L.level = { ox, oy, c };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) L.cells.push({ i, j, x: ox + (i + 0.5) * c, y: oy + (j + 0.5) * c, s: c, rot: 0, shape: 0, tone: 0, ring: 0, ch: 0, line: 0, bg: true, flat: true });
  }
  // as casas do fundo que ficam embaixo da letra, já na curva
  function underLetters(L, inst, pm) {
    if (!L.level) return null;
    const { ox, oy, c } = L.level;
    const out = new Set();
    for (const cell of L.cells) {
      if (cell.bg || cell.edge) continue;
      let p = curveAt(cell.x + inst.dx, cell.y + inst.dy, pm, L);
      if (!p) continue;
      const [x, y] = slicing() ? sliced(p.x, p.y, L, pm) : [p.x, p.y];
      const R = (cell.s * p.sc) / 2 + c * 0.1;
      const cr = Math.cos(p.rot);
      const sr = Math.sin(p.rot);
      const far = R * 1.42;
      for (let j = Math.floor((y - far - oy) / c); j <= (y + far - oy) / c; j++)
        for (let i = Math.floor((x - far - ox) / c); i <= (x + far - ox) / c; i++) {
          const dx = ox + (i + 0.5) * c - x;
          const dy = oy + (j + 0.5) * c - y;
          if (Math.abs(dx * cr + dy * sr) <= R && Math.abs(dy * cr - dx * sr) <= R) out.add(j * 1e5 + i);
        }
    }
    return out;
  }
  const simpleLayout = () => !opts.repeat && (opts.curve || 'none') === 'none' && !slicing();
  const is3D = () => !!opts.depth3d && !(opts.mode === 'fill' && opts.crisp && simpleLayout());

  // cores das faces do bloco: topo claro, lado escuro, sempre diferentes da frente
  function faceColors(front) {
    const ramp = opts.palette.ramp?.length ? opts.palette.ramp : opts.palette.colors;
    const top = ramp.find((c) => c !== front) || front;
    const side = [...ramp].reverse().find((c) => c !== front && c !== top) || opts.palette.ink;
    return { top, side };
  }

  // quadrado de lado s, girado, em volta de (x, y) (sentido horário na tela)
  // fx: largura (o bloco virando de lado, na troca de palavra)
  function square(x, y, s, rot, fx = 1) {
    const h = s / 2;
    const w = h * Math.min(1, Math.abs(fx));
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    return [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h],
    ].map(([a, b]) => [x + a * cr - b * sr, y + a * sr + b * cr]);
  }

  // tudo o que vai ser desenhado, na ordem: fundo, depois letras
  function collect(L, t, live) {
    const pm = phaseAt(t);
    const ph = opts.motion === 'none' ? 0 : pm;
    const root = L;
    const simple = simpleLayout();
    const crisp = opts.mode === 'fill' && opts.crisp && !!L.mask && simple;
    const bgPat = bgPattern();
    const knock = bgPat === 'full' && !!opts.knock;
    const cube = is3D();
    const colors = opts.palette.colors.length ? opts.palette.colors : [opts.palette.ink];
    const bg = [];
    const txt = [];
    const add = (cell, inst, f, s) => {
      if (s < 0.3) return;
      const m = s * (cube ? 1.8 + (opts.depth ?? 100) / 100 : 1) + 2;
      if (f.x < -m || f.y < -m || f.x > L.CW + m || f.y > L.CH + m) return;
      const color = !cell.bg && inst.shift && cell.ci >= 0 ? colors[(cell.ci + inst.shift) % colors.length] : cell.color;
      (cell.bg ? bg : txt).push({ cell, inst, x: f.x, y: f.y, rot: f.rot, s, fx: f.fx, shape: cell.shape, color });
    };
    const now = L.flow ? wordAt(t) : null;
    if (now) L = L.flow.Ls[now.w];
    if (now) collectWords(now, add);
    else if (opts.motion === 'fall') collectFall(add);
    else for (const inst of instances(L, pm)) {
      const hidden = underLetters(L, inst, pm);
      for (const cell of L.cells) {
        if (cell.edge && !crisp) continue;
        if (cell.flat && hidden?.has(cell.j * 1e5 + cell.i)) continue;
        if (!cell.bg && knock && !crisp) continue;
        const f = frame(cell, L, inst, ph, pm, live);
        if (!f) continue;
        add(cell, inst, f, cell.size * f.sc);
      }
    }

    // cair: a trajetória de cada forma já está calculada (dropPlan)
    function collectFall(add) {
      const insts = instances(L, 0);
      const still = (cell, inst) => place(cell, L, inst, 0, 0);
      const hidden = underLetters(L, insts[0], 0);
      for (const inst of insts) for (const cell of L.cells) {
        if (!cell.bg || (cell.flat && hidden?.has(cell.j * 1e5 + cell.i))) continue;
        const f = still(cell, inst);
        if (f) add(cell, inst, live ? withMouse(f, cell, L) : f, cell.size * f.sc);
      }
      const key = [L.CW, opts.amount, opts.curve, opts.bend, opts.offset, opts.rowAlt, opts.slice, opts.sliceN, opts.sliceDir, opts.seed].join('|');
      if (L.fall?.key !== key) {
        const items = [];
        for (const inst of insts) for (const cell of L.cells) {
          if (cell.bg || cell.edge) continue;
          const f = still(cell, inst);
          const s = f ? cell.size * f.sc : 0;
          if (s < 0.3 || f.x < -s / 2 || f.x > L.CW + s / 2 || f.y < -s / 2 || f.y > L.CH + s / 2) continue;
          items.push({ x: f.x, y: f.y, rot: f.rot, s, fx: f.fx, cell, inst, id: (cell.i + 512) * 8192 + cell.j + inst.row * 131 + Math.round(inst.dx / L.W) * 17 });
        }
        L.fall = { key, plan: dropPlan(items, { W: L.CW, H: L.CH, amount: opts.amount / 100 }) };
      }
      const { plan } = L.fall;
      for (const o of plan.items) {
        const f = { ...fallLoop(o, plan, ph, L.CH), sc: 1, fx: o.fx };
        const g = live ? withMouse(f, o.cell, L) : f;
        add(o.cell, o.inst, g, o.s * g.sc);
      }
    }

    // trocar de palavra: parada, é a palavra como sempre; viajando, cada par
    // sai da casa velha e chega na nova (as duas com curva e movimento)
    function collectWords({ w, next, p }, add) {
      const F = root.flow;
      const way = opts.wordWay;
      const insts = instances(L, pm);
      const e = (d) => {
        const k = Math.min(1, Math.max(0, (p - d * 0.5) / 0.5));
        return k * k * (3 - 2 * k);
      };
      if (bgPat !== 'none')
        for (const inst of insts)
          for (const o of wordBackdrop(root)) {
            const a = o.on[w] || 0;
            const b = o.on[next] || 0;
            const k = p && a !== b ? a + (b - a) * e(o.d) : a;
            if (k <= 0.001) continue;
            const f = frame(o.cell, o.L, inst, ph, pm, live);
            if (f) add(o.cell, inst, f, o.cell.size * f.sc * k);
          }
      if (knock) return; // a letra é o buraco: quem troca é o fundo
      if (!p) {
        for (const inst of insts)
          for (const cell of L.cells) {
            if (cell.bg) continue;
            const f = frame(cell, L, inst, ph, pm, live);
            if (f) add(cell, inst, f, cell.size * f.sc);
          }
        return;
      }
      const Lb = F.Ls[next];
      const T = wordTrans(root, w, next);
      const W = L.CW;
      const H = L.CH;
      const pad = Math.max(L.c, Lb.c) * (cube ? 1.8 + (opts.depth ?? 100) / 100 : 1.2) * (opts.curve === 'bulge' ? 2 : 1) + 4;
      const end = (f, cell) => ({ x: f.x, y: f.y, rot: f.rot, s: cell.size * f.sc });
      const both = [];
      for (const inst of insts)
        for (const q of p < 0.5 ? T.a : T.b) {
          const fa = place(q.a, L, inst, ph, pm);
          const fb = place(q.b, Lb, inst, ph, pm);
          if (!fa || !fb) continue;
          // fileira repetida: quem está fora do quadro nas duas pontas não viaja
          if (Math.max(fa.x, fb.x) < -pad || Math.min(fa.x, fb.x) > W + pad) continue;
          const a = end(fa, q.a);
          const b = end(fb, q.b);
          const lp = localProgress(way, p, wordDelay(way, { ua: a.x / W, va: a.y / H, ub: b.x / W, h: q.h }));
          const same = q.a.shape === q.b.shape && q.a.color === q.b.color;
          const v = travel(way, a, b, lp, { W, H, h: q.h, h2: q.h2, kind: q.kind, same, pad });
          const cell = v.side ? q.b : q.a;
          let f = { x: v.x, y: v.y, rot: v.rot, sc: 1, fx: v.fx * (inst.flip ? -1 : 1) };
          if (live) f = withMouse(f, cell, L);
          both.push([cell, inst, f, v.s * f.sc]);
        }
      for (const o of both) add(...o);
    }
    const img = (it) => ({ k: 'img', x: it.x, y: it.y, rot: it.rot, s: it.s, fx: it.fx, shape: it.shape, color: it.color });
    const bgOps = [];
    for (const it of bg) {
      if (L.plate) {
        bgOps.push({ k: 'poly', pts: square(it.x, it.y, it.cell.s * (it.s / it.cell.size) + 0.5, it.rot), color: L.plate });
      }
      bgOps.push(img(it));
    }
    // eco: a palavra de novo atrás, chapada, uma cor por cópia, cada uma mais longe
    if (opts.echo > 0 && !knock) {
      const a = ((opts.echoAngle ?? 45) * Math.PI) / 180;
      const step = (Math.min(L.CW, L.CH) * (opts.echoGap ?? 30)) / 1000;
      for (let e = opts.echo; e >= 1; e--) {
        const color = colors[(e - 1) % colors.length];
        const [dx, dy] = [Math.cos(a) * step * e, Math.sin(a) * step * e];
        for (const it of txt) bgOps.push({ k: 'poly', pts: square(it.x + dx, it.y + dy, it.s, it.rot), color });
      }
      // a da frente tem chão escuro: as formas se leem por cima das cópias
      for (const it of txt) bgOps.push({ k: 'poly', pts: square(it.x, it.y, it.s, it.rot), color: opts.palette.ink });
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
        const P = square(it.x, it.y, it.s, it.rot, it.fx);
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

  // Preenchida com borda exata: a letra que mudou de tamanho leva o recorte dela junto.
  // Devolve um recorte por letra mudada e um pro resto; null = todas em 100%
  const resized = (L) => Object.entries(opts.letters || {}).filter(([ch, o]) => o?.size && o.size !== 100 && L.cen?.has(+ch)).map(([ch]) => +ch);
  function cutLetters(L, src, k = 1) {
    const own = resized(L);
    if (!own.length) return null;
    const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
    const rest = make(src.width, src.height);
    const rx = rest.getContext('2d');
    rx.drawImage(src, 0, 0);
    const parts = [{ ch: null, canvas: rest, x: 0, y: 0 }];
    const rowsOf = L.mask.chars;
    rowsOf.forEach((line, li) => {
      const top = li ? (rowsOf[li - 1].y1 + line.y0) / 2 : 0;
      const low = rowsOf[li + 1] ? (line.y1 + rowsOf[li + 1].y0) / 2 : L.H;
      line.row.forEach((g, gi) => {
        if (!own.includes(g.idx)) return;
        const x0 = (gi ? (line.row[gi - 1].x1 + g.x0) / 2 : 0) * k;
        const x1 = (line.row[gi + 1] ? (g.x1 + line.row[gi + 1].x0) / 2 : L.W) * k;
        const [y0, y1] = [top * k, low * k];
        const e = L.cen.get(g.idx);
        const [cx, cy] = [(e[0] / e[2]) * k, (e[1] / e[2]) * k];
        const s = opts.letters[g.idx].size / 100;
        const at = (v, c) => c + (v - c) * s;
        const bx = Math.max(0, Math.floor(at(x0, cx)));
        const by = Math.max(0, Math.floor(at(y0, cy)));
        const cv = make(Math.min(src.width, at(x1, cx)) - bx, Math.min(src.height, at(y1, cy)) - by);
        cv.getContext('2d').drawImage(src, x0, y0, x1 - x0, y1 - y0, at(x0, cx) - bx, at(y0, cy) - by, (x1 - x0) * s, (y1 - y0) * s);
        rx.clearRect(x0, y0, x1 - x0, y1 - y0);
        parts.push({ ch: g.idx, canvas: cv, x: bx, y: by });
      });
    });
    return parts;
  }
  const partsOf = (L) => (L.parts ??= cutLetters(L, L.mask.canvas) || [{ ch: null, canvas: L.mask.canvas, x: 0, y: 0, all: true }]);
  const opsOf = (C, part, parts) => (part.all ? C.txtOps : C.txtOps.filter((_, i) => (part.ch == null ? !parts.some((p) => p.ch === C.txt[i].cell.ch) : C.txt[i].cell.ch === part.ch)));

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
      if (o.fx !== 1) g.scale(o.fx, 1);
      // menos de um pixel a mais: a vizinha cobre a emenda
      const s = o.s > 3 ? o.s + 0.8 : o.s;
      g.drawImage(sprite(o.shape, o.color), -s / 2, -s / 2, s, s);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // opaque: pinta o fundo mesmo com "Sem fundo" ligado (vídeo e Textura)
  const glyph = createGlyph();
  function paint(c2, L, t, live, opaque = false) {
    const pal = opts.palette;
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.globalCompositeOperation = 'source-over';
    const clear = (!!opts.noBg || !!rec?.clear) && !opaque;
    if (clear) c2.clearRect(0, 0, L.CW, L.CH);
    else {
      c2.fillStyle = pal.bg;
      c2.fillRect(0, 0, L.CW, L.CH);
    }
    // a letra só: desenho próprio, sem célula nem fonte
    if (isGlyph(opts.mode)) return glyph.paint(c2, L.CW, L.CH, opts, t, period(), live);
    if (!atlas) return;
    const C = collect(L, t, live);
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
      if (!L.solidCv || L.solidColor !== col || L.solidOf !== partsOf(L)) {
        L.solidOf = partsOf(L);
        const solid = L.solidCv || document.createElement('canvas');
        solid.width = L.W;
        solid.height = L.H;
        const sx = solid.getContext('2d');
        for (const p of partsOf(L)) sx.drawImage(p.canvas, p.x, p.y);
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
      const parts = partsOf(L);
      for (const part of parts) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, L.W, L.H);
        drawOps(g, opsOf(C, part, parts));
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(part.canvas, part.x, part.y);
        g.globalCompositeOperation = 'source-over';
        c2.drawImage(layer, 0, 0);
      }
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

  function wrapped(W, H, k) {
    lineSet = wrapText(W, H);
    try {
      return build(W, H, k);
    } finally {
      lineSet = null;
    }
  }
  function getLayout(W, H, k = 1, only = null) {
    if (isGlyph(opts.mode)) return { CW: W, CH: H, W, H };
    side = Math.min(W, H);
    const rows = opts.repeat ? Math.max(1, opts.rows | 0) : 1;
    const sig = `${W}x${H}x${k}x${rows}`;
    if (layoutCache && layoutCache.sig === sig) return layoutCache;
    if (recLayout && recLayout.sig === sig) return recLayout;
    const Ls = opts.wordsOn ? buildWords(W, H / rows, k, only) : [wrapped(W, H / rows, k)];
    for (const Lw of Ls) if (Lw) ((Lw.CW = W), (Lw.CH = H), (Lw.rowsN = rows));
    const L = Ls.find(Boolean);
    if (Ls.length > 1) L.flow = { Ls, trans: [], bg: null };
    fillCellsForCrisp(L);
    levelBg(L);
    decorate(L);
    L.sig = sig;
    if (rec && W === rec.canvas.width && H === rec.canvas.height) recLayout = L;
    else if (k === 1 && !only) layoutCache = L;
    return L;
  }

  function time() {
    return playing ? (performance.now() - t0) / 1000 : pausedAt;
  }
  function animating() {
    if (!opts) return false;
    return opts.motion !== 'none' || !!wordTiming() || (opts.repeat && opts.marquee) || (slicing() && opts.sliceMove) || (opts.curveMove && (opts.curve || 'none') !== 'none');
  }
  const finish = createFinish2D();
  const finishTo = (c, t) => finish.run(c, opts, t / period(), animating());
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
    finishTo(canvas, t);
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
  // o que não combina sai aqui, num lugar só (o painel esconde os mesmos)
  function normal(o) {
    const n = { ...o };
    const list = n.words ? parseWords(n.wordList) : [];
    n.wordsOn = list.length > 1;
    n.wordHold = Math.max(0.1, (n.wordHold ?? 10) / 10);
    if (n.words && !n.wordsOn) n.text = list[0] || '';
    n.fit = !!n.fitWidth && !n.repeat && n.curve !== 'arc' && n.curve !== 'circle';
    n.fitBend = n.fit && (n.curve === 'wave' || n.curve === 'skew') ? n.bend : 0;
    if (n.words) {
      n.letters = {};
      n.editLetters = false;
      if (['assemble', 'type', 'fall'].includes(n.motion)) n.motion = 'none';
    }
    if (n.motion === 'fall') n.marquee = n.curveMove = false;
    // as formas saem do lugar: a borda exata cortaria todas no caminho
    if (n.words || n.motion === 'fall') n.crisp = n.solid = false;
    return n;
  }
  // volta pro começo de uma palavra (a que está sendo digitada)
  function showWord(i) {
    const T = opts && wordTiming();
    const at = T ? Math.min(T.n - 1, Math.max(0, i)) * T.one - T.hold / 2 : 0;
    pausedAt = at;
    t0 = performance.now() - at * 1000;
    kick();
  }
  function setOptions(o) {
    const prev = opts;
    opts = normal(o);
    const layoutKeys = ['text', 'font', 'weight', 'size', 'px', 'tracking', 'leading', 'align', 'mode', 'cell', 'cellAuto', 'big', 'wrap', 'glow', 'rings', 'ringDir', 'spacing', 'backdrop', 'bgPat', 'crisp', 'fontRev', 'repeat', 'rows', 'curve', 'knock', 'fit', 'fitBend', 'wordsOn', 'wordList'];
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
    const t = time();
    const now = wordAt(t);
    const L = getLayout(c.width, c.height, k, opts.wordsOn ? [now.w, now.next] : null);
    const g = c.getContext('2d');
    if (!g) throw new Error('Canvas grande demais para gerar PNG');
    paint(g, L, t, false, opaque);
    finishTo(c, t);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  // SVG: as mesmas casas, cada uma com o desenho vetorial da forma. Na
  // Preenchida, o recorte é a letra de verdade (texto com a fonte embutida)
  // as letras viram contorno: o arquivo abre igual em qualquer programa, tendo
  // ou não a fonte
  function lettersPath(M, W, H, L = null) {
    const k = Math.min(4, 5000 / Math.max(W, H));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) });
    const x = c.getContext('2d', { willReadFrequently: true });
    x.textBaseline = 'alphabetic';
    for (const p of M.placed) {
      x.setTransform(k, 0, 0, k * (p.k || 1), 0, p.y * k);
      x.font = fontString(opts.weight, p.px || M.px, opts.font);
      let pre = '';
      [...p.text].forEach((ch, i) => {
        x.fillText(ch, p.x + x.measureText(pre + ch).width - x.measureText(ch).width + i * (p.track ?? M.track), 0);
        pre += ch;
      });
    }
    const parts = L && cutLetters(L, c, k);
    if (parts)
      return parts.map((p) => {
        const full = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
        const fx = full.getContext('2d', { willReadFrequently: true });
        fx.drawImage(p.canvas, p.x, p.y);
        return { ...p, d: outlinePath({ data: fx.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }, k) };
      });
    return outlinePath({ data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }, k);
  }

  /** A casa que está na tela, em px do canvas (pode ser menor que a do controle). */
  function shownCell() {
    if (!opts || !canvas.width) return 0;
    getLayout(canvas.width, canvas.height);
    return cellNow || opts.cell;
  }
  const canWrap = () => !!opts && !isGlyph(opts.mode) && !opts.wordsOn && !oneLine() && !/\n/.test(String(opts.text || '').trim()) && /\S\s+\S|[\u3040-\u30ff\u3400-\u9fff]{3}/.test(String(opts.text || ''));

  async function exportSVG() {
    const W = canvas.width;
    const H = canvas.height;
    if (isGlyph(opts.mode)) {
      const v = createSvgContext(W, H);
      if (!opts.noBg) ((v.fillStyle = opts.palette.bg), v.fillRect(0, 0, W, H));
      glyph.paint(v, W, H, opts, time(), period(), false);
      return v.toBlob();
    }
    await ensureAtlas();
    const L = getLayout(W, H);
    const t = time();
    const C = collect(L, t, false);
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
          return `<g transform="translate(${r(o.x)} ${r(o.y)})${deg ? ` rotate(${deg})` : ''}${o.fx !== 1 ? ` scale(${r(o.fx)} 1)` : ''} translate(${r(-o.s / 2)} ${r(-o.s / 2)})">${def.draw(r(o.s), o.color, 'tl')}</g>`;
        })
        .join('');
    let extraDefs = '';
    let body = '';
    const bgSvg = svgOps(C.bgOps);
    if (C.crisp) {
      const M = L.mask;
      const shape = lettersPath(M, W, H);
      const letter = (extra = '') => `<path d="${shape}" fill-rule="evenodd" ${extra}/>`;
      if (C.knock) {
        extraDefs += `<mask id="kt-knock"><rect width="${W}" height="${H}" fill="#fff"/>${letter('fill="#000"')}</mask>`;
        body = `<g mask="url(#kt-knock)">${bgSvg}</g>`;
      } else {
        const own = lettersPath(M, W, H, L);
        const parts = Array.isArray(own) ? own : [{ d: shape, all: true }];
        // máscara, e não clipPath: o Illustrator ignora um recorte feito de texto
        const edge = (d, extra) => `<path d="${d}" fill-rule="evenodd" ${extra}/>`;
        parts.forEach((p, i) => (extraDefs += `<mask id="kt-clip${i || ''}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${edge(p.d, 'fill="#fff"')}</mask>`));
        const solid = opts.solid ? parts.map((p) => edge(p.d, `fill="${solidColor()}"`)).join('') : '';
        body = `${solid}${bgSvg}${parts.map((p, i) => `<g mask="url(#kt-clip${i || ''})">${svgOps(opsOf(C, p, parts))}</g>`).join('')}`;
      }
    } else body = bgSvg + svgOps(C.txtOps);
    const maskDefs = [...masks]
      .map((k) => {
        const d = defs[k];
        return `<mask id="${d.maskId}" maskContentUnits="objectBoundingBox"><image href="${d.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></mask>`;
      })
      .join('');
    const allDefs = maskDefs + extraDefs;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${allDefs ? `<defs>${allDefs}</defs>` : ''}${opts.noBg ? '' : `<rect width="${W}" height="${H}" fill="${opts.palette.bg}"/>`}${body}</svg>`;
    return new Blob([svg], { type: 'image/svg+xml' });
  }

  function pickMime() {
    const list = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  function recFrame() {
    if (rec.recorder.busy) return;
    const t = (recNow(rec.recorder) - rec.start) / 1000;
    if (t >= rec.dur) {
      if (rec.recorder.state !== 'inactive') rec.recorder.stop();
      return;
    }
    const v = rec.canvas;
    paint(rec.ctx, getLayout(v.width, v.height, rec.k), rec.from + t, false, !rec.clear);
    finishTo(v, rec.from + t);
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
  // clear: sem o fundo (só faz sentido em PNG, ver filmFrames)
  function recordLoop(onDone, size = null, { clear = false } = {}) {
    if (rec || !window.MediaRecorder) return onDone?.(null);
    const recCanvas = document.createElement('canvas');
    [recCanvas.width, recCanvas.height] = size || [canvas.width, canvas.height].map((v) => Math.max(2, Math.round(v / 2) * 2)); // H.264 exige par
    const recCtx = recCanvas.getContext('2d');
    const film = steadyRecorder(recCanvas);
    const stream = film?.stream || recCanvas.captureStream(0);
    const mimeType = pickMime();
    const recorder = film || new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 16e6 } : undefined);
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
    const per = period();
    const now = time();
    // as casas crescem junto com o vídeo, pra ele sair igual à prévia
    const k = size ? Math.max(...size) / Math.max(canvas.width, canvas.height) : 1;
    rec = { recorder, canvas: recCanvas, ctx: recCtx, k, track: stream.getVideoTracks()[0], start: 0, clear, dur: per, from: Math.ceil(now / per) * per };
    try {
      // monta as casas antes de contar o tempo: em 1080p isso demora um pouco
      const L = getLayout(recCanvas.width, recCanvas.height, k);
      L.flow?.Ls.forEach((_, w) => wordTrans(L, w, (w + 1) % L.flow.Ls.length));
      recorder.start();
    } catch (err) {
      console.error(err);
      stream.getTracks().forEach((t) => t.stop());
      rec = recLayout = null;
      return onDone?.(null);
    }
    rec.start = recNow(recorder);
    recFrame();
    if (!playing) start();
    kick();
  }

  function dispose() {
    disposed = true;
    finish.dispose();
    glyph.dispose();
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
    showWord,
    period,
    burst,
    letterAt,
    blockAt: (x, y) => glyph.hit(x, y),
    invalidate,
    start,
    stop,
    renderAt: (t) => {
      if (!opts) return;
      paint(ctx, getLayout(canvas.width, canvas.height), t, true);
    },
    exportPNG,
    exportSVG,
    shownCell,
    ringRoom: () => (shownCell(), ringRoom),
    canWrap,
    recordLoop,
    isRecording: () => !!rec,
    isAnimating: animating,
    dispose,
    _layout: () => layoutCache,
  };
}
