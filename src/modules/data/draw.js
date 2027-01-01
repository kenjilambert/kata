// Pinta as peças do gráfico com as formas do Kata. Serve pra tela, PNG e SVG:
// o mesmo desenho sai num canvas ou num arquivo vetorial (core/svgContext.js).
import { paintField } from './field.js';
import { drawVideoShape } from '../video-tiles/shapes.js';
import { formMatrices, formOf, formsNow, formValue } from '../../core/shapeForm.js';
import { TWIN } from './state.js';
import { outlineOf, wallsOf } from './space.js';
import { heartOf } from './aid.js';
import { blend } from './mix.js';
import { renderOptic } from './optics.js';
import { drawFigure, FIGURES } from '../../core/elastic.js';
import { figForm, figPool } from './figs.js';
import { contrastRatio, relativeLuminance } from '../../core/color.js';

const TAU = Math.PI * 2;
const CORNER = ['tl', 'tr', 'br', 'bl'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - (1 - t) ** 3;
export const FILLS = ['flat', 'shapes', 'stripes', 'dots', 'dither', 'mixed', 'fade', 'gel', 'grain', 'lines', 'nest', 'photo', 'bayer', 'half', 'figs', 'knit', 'riot'];
/** As que seguem o tamanho da peça em vez de repetir uma célula. */
const RICH = new Set(['fade', 'gel', 'grain', 'lines', 'nest', 'photo', 'bayer', 'half', 'figs', 'knit']);
/** Cada cor com uma matéria diferente. */
const RIOT = ['bayer', 'figs', 'lines', 'half', 'knit', 'nest', 'grain'];
// Bayer 8×8: a ordem em que os pixels acendem
const BAYER8 = (() => {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) m = Array.from({ length: n * 2 }, (_, y) => Array.from({ length: n * 2 }, (_, x) => m[y % n][x % n] * 4 + [0, 2, 3, 1][(y >= n ? 2 : 0) + (x >= n ? 1 : 0)]));
  return m.map((l) => l.map((v) => (v + 0.5) / 64));
})();
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
// pontos soltos, do ralo ao cheio: uma folha por cor, dez densidades
const GRAIN = 10;
const grains = new Map();
function grainOf(color, px) {
  const key = color + px;
  let g = grains.get(key);
  if (g) return g;
  if (grains.size > 40) grains.clear();
  const N = 96;
  g = Array.from({ length: GRAIN }, (_, k) => {
    const c = document.createElement('canvas');
    c.width = c.height = N * px;
    const x = c.getContext('2d');
    x.fillStyle = color;
    const q = ((k + 0.5) / GRAIN) ** 1.35;
    for (let i = 0; i < N * N; i++) {
      // ruído azul de mentira: o vizinho nunca sorteia parecido
      const v = (((i % N) * 0.7548776662 + Math.floor(i / N) * 0.5698402909) % 1) * 0.55 + (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1 * 0.45;
      if (v < q) x.fillRect((i % N) * px, Math.floor(i / N) * px, px, px);
    }
    return c;
  });
  grains.set(key, g);
  return g;
}
const MIX = ['shapes', 'flat', 'stripes', 'dots', 'dither'];
const BASIC = ['quarterCircle', 'triangle', 'disc', 'square'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Cores do tema na ordem em que os dados usam: as que somem no fundo ficam de fora. */
// carimbos das letras pequenas
const CUT = 80;
let sheet = null;
export function inks(background, colors) {
  const bg = background || '#0a0a0a';
  const all = [...new Set(colors.map((c) => (typeof c === 'string' ? c : c.color).toLowerCase()))].filter((c) => /^#[0-9a-f]{6}$/.test(c) && c !== bg.toLowerCase());
  let list = all.filter((c) => contrastRatio(c, bg) >= 1.5);
  if (!list.length) list = all.length ? all : [relativeLuminance(bg) > 0.4 ? '#0a0a0a' : '#f4efe4'];
  const by = [...list].sort((a, b) => contrastRatio(a, bg) - contrastRatio(b, bg));
  const best = by.at(-1);
  const fg = contrastRatio(best, bg) >= 6 ? best : relativeLuminance(bg) > 0.35 ? '#0a0a0a' : '#f4efe4';
  return { bg, list, fg, ramp: by.map((c) => list.indexOf(c)) };
}

/**
 * @param {CanvasRenderingContext2D} ctx  canvas ou createSvgContext
 * @param {object} S
 *   marks, W, H, ink (inks), u, fill, cell (px da peça), shapes [chaves], ground (peça cheia),
 *   round, grow (0 a 1: entrada), beat (null ou 0 a 1: textura viva), font, clear, cells ('size'|'tile'|'full')
 */
export function draw(ctx, S) {
  const { W, H, ink, u } = S;
  // o acabamento passa na arte; a letra pode vir depois, limpa, por cima
  let V3 = false; // em 3D, nome coberto passa pra frente (ver space.js)
  const isText = (m) => m.k === 'text' || m.k === 'plate' || !!m.crisp;
  const mine = (m) => !m.ghost && (!S.only || isText(m) === (S.only === 'text'));
  const marks = S.marks.filter(mine);
  const svg = !ctx.getContextAttributes; // só o canvas de verdade tem
  const n = ink.list.length;
  const shapes = S.shapes?.length ? S.shapes : BASIC;
  const beat = S.beat;
  const made = new Map();
  const special = { fg: [ink.fg, 1], soft: [ink.fg, 0.72], axis: [ink.fg, 0.5], grid: [ink.fg, 0.15], bg: [ink.bg, 1], quiet: [ink.fg, 0.14] };
  const hush = blend(ink.bg, ink.fg, 0.14);
  const colorOf = (c) => (typeof c === 'string' ? (c === 'bg' || c === 'ground' ? ink.bg : c === 'fg' ? ink.fg : c === 'quiet' ? hush : c) : again(c));
  const tones = new Map();
  /** A mesma cor mais clara ou mais funda, a que ficar mais longe das outras e ainda aparecer no fundo. */
  const tinted = (hex, turn) => {
    const key = hex + turn;
    if (tones.has(key)) return tones.get(key);
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
    const k = Math.min(0.75, 0.42 + 0.14 * turn);
    const list = [ink.fg, relativeLuminance(ink.bg) > 0.35 ? '#000000' : '#ffffff', ink.bg].map((to) => blend(hex, to, k)).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
    const score = (c) => Math.min(...ink.list.map((o) => far(c, o)), ...[...tones.values()].map((o) => far(c, o))) * (contrastRatio(c, ink.bg) < 2.2 ? 0.4 : 1);
    const best = list.sort((a, b) => score(b) - score(a))[0] || hex;
    tones.set(key, best);
    return best;
  };
  // segunda volta de cores num preenchimento que não troca de desenho, ou coberto pelos ícones: a mesma cor, mais funda
  const again = (c) => {
    const hex = ink.list[((c % n) + n) % n];
    const turn = Math.floor(c / n);
    if (!(turn > 0 && (S.signs || RICH.has(S.fill)))) return hex;
    // na tabela da pessoa, a quarta série não pode parecer a primeira apagada
    return S.own ? tinted(hex, turn) : blend(hex, ink.bg, Math.min(0.72, 0.46 * turn));
  };
  const styleOf = (c) => {
    if (typeof c === 'string') return S.fill === 'mixed' ? 'flat' : S.fill === 'riot' ? 'bayer' : S.fill;
    if (S.fill === 'riot') return RIOT[((c % RIOT.length) + RIOT.length) % RIOT.length];
    // acabaram as cores: a próxima volta troca o desenho, não inventa cor
    const turn = Math.floor(c / n);
    if (S.fill === 'mixed') return MIX[c % MIX.length];
    if (!turn || RICH.has(S.fill)) return S.fill;
    const rest = FILLS.slice(0, 5).filter((f) => f !== S.fill);
    return [S.fill, ...rest][turn % 5];
  };
  const wave = (i, j) => (beat == null ? 0 : (((beat * 2 - (i + j) / 8) % 1) + 1) % 1);

  /** Uma célula da textura, de lado s, no canto 0,0. */
  const cellArt = (g, style, c, i, j, s) => {
    const color = colorOf(c);
    const w = wave(i, j);
    if (style === 'shapes') {
      const shape = shapes[(typeof c === 'string' ? 0 : c) % shapes.length];
      const turn = ((i * 7 + j * 5 + i * j) % 4) * 90;
      // no meio da onda a peça dá um quarto de volta
      const spin = beat == null ? 0 : ease(clamp((w - 0.35) / 0.3, 0, 1)) * 90;
      if (S.ground) (g.fillStyle = color), g.fillRect(0, 0, s, s);
      g.save();
      g.translate(s / 2, s / 2);
      if (spin && !sent(shape)) g.rotate((spin * Math.PI) / 180);
      drawVideoShape(g, shape, CORNER[(turn / 90) % 4], 0, 0, s, S.ground ? 0.86 : 1, S.ground ? ink.bg : color);
      g.restore();
    } else if (style === 'stripes') {
      g.fillStyle = color;
      // faixa inclinada que emenda de célula em célula
      const k = beat == null ? 0 : ((beat * 4) % 1) * s;
      const t = s * 0.5;
      for (let q = -2; q < 2; q++) {
        const x = q * s + k;
        const pts = [[x, s], [x + t, s], [x + t + s, 0], [x + s, 0]];
        clipPoly(g, pts, s);
      }
    } else if (style === 'dots') {
      const r = s * (0.36 + (beat == null ? 0 : 0.12 * Math.sin(w * TAU)));
      g.fillStyle = color;
      g.beginPath();
      g.arc(s / 2, s / 2, r, 0, TAU);
      g.fill();
    } else if (style === 'dither') {
      const q = s / 4;
      const level = 9.5 + (beat == null ? 0 : 5 * Math.sin(w * TAU));
      g.fillStyle = color;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (BAYER[y * 4 + x] < level) g.fillRect(x * q, y * q, q + (svg ? 0 : 0.3), q + (svg ? 0 : 0.3));
    }
  };
  /** O ladrilho 8×8 que se repete, já pintado (só no canvas). */
  const tileOf = (style, c) => {
    const key = style + c;
    let t = made.get(key);
    if (!t) {
      const px = clamp(Math.round(S.cell * (S.scale || 1)), 4, 200);
      const cv = document.createElement('canvas');
      const N = 8;
      cv.width = cv.height = px * N;
      const g = cv.getContext('2d');
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        g.save();
        g.translate(i * px, j * px);
        cellArt(g, style, c, i, j, px);
        g.restore();
      }
      made.set(key, (t = { p: ctx.createPattern(cv, 'repeat'), px }));
    }
    return t;
  };
  /** O contorno que a pessoa pediu, com ou sem o miolo. */
  const paint = (m, trace, box, ring) => {
    const got = m.bare ? 'flat' : fillIn(m, trace, box, ring);
    if (!m.edgeW) return got;
    ctx.save();
    ctx.globalAlpha = clamp((m.see ?? 1) * (m.fade ?? 1), 0, 1);
    ctx.strokeStyle = m.edgeC === 'fg' ? ink.fg : m.edgeC === 'self' ? colorOf(m.c) : m.edgeC === 'next' ? colorOf(typeof m.c === 'number' ? (m.c + 1) % n : 'fg') : ink.bg;
    ctx.lineWidth = m.edgeW;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    trace();
    ctx.stroke();
    ctx.restore();
    return got;
  };
  /** Pinta o caminho atual. box = onde a textura se apoia. */
  const fillIn = (m, trace, box, ring) => {
    const s = special[m.c];
    ctx.globalAlpha = (s ? s[1] : 1) * (m.see ?? 1) * (m.fade ?? 1);
    let style = s || m.solid ? 'flat' : styleOf(m.c);
    // peça pequena demais pra caber textura fica lisa
    const small = Math.min(box.w, box.h) < (S.fill === 'photo' || S.fill === 'fade' ? 1.2 * u : m.k === 'rect' || RICH.has(style) ? 5 * u : S.cell * 1.7);
    // fatia fina: a caixa é do círculo todo, mas ali não cabe textura nenhuma
    const sliver = m.k === 'arc' && Math.abs(m.a1 - m.a0) * m.r1 < 3 * u;
    if (small || sliver || (m.key && RICH.has(style))) style = 'flat';
    if (style !== 'flat' && ring && ring.r1 - ring.r0 < S.cell * 0.55) style = 'flat';
    // bola pequena da segunda volta de cores: vazada, pra não confundir com a primeira
    if (small && !s && m.k === 'dot' && m.c >= n && m.r > 5 * u) return hollow(m, trace);
    if (style === 'flat') {
      ctx.fillStyle = s ? s[0] : colorOf(m.c);
      ctx.beginPath();
      trace();
      ctx.fill(m.k === 'loops' ? 'evenodd' : 'nonzero');
      return style;
    }
    if (RICH.has(style)) return rich(m, trace, box, ring, style);
    const thick = m.k === 'rect' || m.k === 'dot' ? Math.min(box.w, box.h) : 0;
    const size = thick ? thick / Math.max(1, Math.round(thick / S.cell)) : S.cell;
    if (!S.ground && style === 'shapes' && !svg) {
      // sem chão a peça perderia o contorno: um véu da própria cor segura a forma
      ctx.save();
      ctx.globalAlpha *= 0.22;
      ctx.fillStyle = colorOf(m.c);
      ctx.beginPath();
      trace();
      ctx.fill(m.k === 'loops' ? 'evenodd' : 'nonzero');
      ctx.restore();
    } else if (!svg && style !== 'shapes') {
      ctx.save();
      ctx.globalAlpha *= 0.22;
      ctx.fillStyle = colorOf(m.c);
      ctx.beginPath();
      trace();
      ctx.fill(m.k === 'loops' ? 'evenodd' : 'nonzero');
      ctx.restore();
    }
    const bent = ring && ring.r0 > ring.r1 * 0.3 && (style === 'shapes' || style === 'dots');
    if (bent) return around(m, trace, style, ring);
    if (!svg) {
      const t = tileOf(style, m.c);
      const k = size / t.px;
      t.p.setTransform(new DOMMatrix([k, 0, 0, k, box.x, box.y]));
      ctx.fillStyle = t.p;
      ctx.beginPath();
      trace();
      ctx.fill(m.k === 'loops' ? 'evenodd' : 'nonzero');
      return outline(m, trace), style;
    }
    // vetor: recorta a peça e desenha célula por célula
    const a = ctx.globalAlpha;
    if (style !== 'shapes' || !S.ground) {
      ctx.globalAlpha = a * 0.22;
      ctx.fillStyle = colorOf(m.c);
      ctx.beginPath();
      trace();
      ctx.fill(m.k === 'loops' ? 'evenodd' : 'nonzero');
      ctx.globalAlpha = a;
    }
    ctx.save();
    ctx.beginPath();
    trace();
    ctx.clip();
    const [c, r] = [Math.ceil(box.w / size - 1e-6), Math.ceil(box.h / size - 1e-6)];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
      ctx.save();
      ctx.translate(box.x + i * size, box.y + j * size);
      cellArt(ctx, style, m.c, i % 8, j % 8, size);
      ctx.restore();
    }
    ctx.restore();
    outline(m, trace);
    return style;
  };
  const look = S.look || {};
  const light = relativeLuminance(ink.bg) > 0.4;
  /** A cor de onde o degradê sai: a de baixo na escala do tema, o fundo, ou um clarão. */
  const lowOf = (m) => {
    const c = colorOf(m.c);
    if (look.fadeTo === 'ground') return [c, 0];
    if (look.fadeTo === 'light') return [blend(c, light ? '#ffffff' : ink.fg, 0.82), 1];
    const at = typeof m.c === 'number' ? ink.ramp.indexOf(((m.c % n) + n) % n) : -1;
    return [at > 0 ? ink.list[ink.ramp[at - 1]] : blend(c, ink.bg, 0.78), 1];
  };
  const AXIS = { b: [0, -1], t: [0, 1], l: [1, 0], r: [-1, 0] };
  /** De onde até onde a cor anda: do pé da peça até a ponta que marca o valor. */
  const spanOf = (m, box, ring) => {
    if (ring) return null;
    let [dx, dy] = (m.k === 'rect' && AXIS[m.from]) || [0, -1];
    const a = ((look.fadeTurn || 0) * Math.PI) / 180;
    [dx, dy] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
    const half = (Math.abs(dx) * box.w + Math.abs(dy) * box.h) / 2;
    const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
    return { dx, dy, half, cx, cy, p: [cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half] };
  };
  const rule = (m) => (m.k === 'loops' ? 'evenodd' : 'nonzero');
  const go = (trace) => (ctx.beginPath(), trace());
  function rich(m, trace, box, ring, style) {
    const c = colorOf(m.c);
    const a = ctx.globalAlpha;
    const at = spanOf(m, box, ring);
    const move = beat == null ? 0 : beat;
    if (style === 'fade' || (svg && style === 'grain')) {
      const [low, see] = lowOf(m);
      const g = at ? ctx.createLinearGradient(...at.p) : ctx.createRadialGradient(m.x, m.y, Math.max(0, ring.r0), m.x, m.y, Math.max(1, ring.r1));
      const k = look.fadeAt ?? 0;
      g.addColorStop(0, rgba(low, see));
      // com a peça viva, o meio do degradê sobe e desce
      g.addColorStop(clamp(k + (1 - k) * (0.5 + (beat == null ? 0 : 0.22 * Math.sin((move + (m.o || 0)) * TAU))), 0.02, 0.98), see ? blend(low, c, 0.55) : rgba(c, 0.5));
      g.addColorStop(1, c);
      ctx.fillStyle = g;
      go(trace);
      ctx.fill(rule(m));
    } else if (style === 'gel') {
      // gel: miolo quase transparente, borda acesa e um halo que escorre
      const s = Math.min(box.w, box.h, S.cell * 6);
      const many = marks.length > 500;
      const breathe = beat == null ? 1 : 1 + 0.35 * Math.sin((move + (m.o || 0) * 0.7) * TAU);
      ctx.save();
      const g = at ? ctx.createLinearGradient(...at.p) : ctx.createRadialGradient(m.x, m.y, Math.max(0, ring.r0), m.x, m.y, Math.max(1, ring.r1));
      const [low] = lowOf(m);
      g.addColorStop(0, rgba(low, 0.12));
      g.addColorStop(0.55, rgba(c, 0.34));
      g.addColorStop(1, rgba(c, 0.86));
      if (!many) (ctx.shadowColor = c), (ctx.shadowBlur = s * 0.42 * breathe * (S.scale || 1));
      ctx.fillStyle = g;
      go(trace);
      ctx.fill(rule(m));
      ctx.shadowBlur = many ? 0 : s * 0.2 * (S.scale || 1);
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = blend(c, light ? '#ffffff' : ink.fg, light ? 0.1 : 0.3);
      ctx.lineWidth = Math.max(1.4 * u, s * 0.045);
      ctx.lineJoin = 'round';
      go(trace);
      ctx.stroke();
      ctx.restore();
    } else if (style === 'photo') {
      const pic = S.photo;
      const [pw, ph] = pic ? [pic.videoWidth || pic.width, pic.videoHeight || pic.height] : [0, 0];
      ctx.save();
      if (!pw) return ctx.restore(), rich(m, trace, box, ring, 'fade');
      go(trace);
      ctx.clip(rule(m));
      const B = look.photoHow === 'each' ? box : { x: 0, y: 0, w: W, h: H };
      const k = Math.max(B.w / pw, B.h / ph) * (look.photoZoom || 1);
      const [w, h] = [pw * k, ph * k];
      const [x, y] = [B.x + (B.w - w) / 2, B.y + (B.h - h) / 2];
      if (svg) ctx.picture(S.photoUrl, x, y, w, h);
      else ctx.drawImage(pic, x, y, w, h);
      const t = look.photoTint ?? 0.35;
      if (t > 0) {
        ctx.globalCompositeOperation = light ? 'screen' : 'multiply';
        ctx.globalAlpha = a * Math.min(1, t * 1.25);
        ctx.fillStyle = c;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.globalCompositeOperation = 'source-over';
        if (t > 0.6) (ctx.globalAlpha = a * (t - 0.6) * 1.4), ctx.fillRect(box.x, box.y, box.w, box.h);
      }
      ctx.restore();
    } else if (style === 'bayer' || style === 'half' || style === 'knit' || style === 'figs') {
      ctx.save();
      go(trace);
      ctx.clip(rule(m));
      tiled(m, box, ring, style, at, c, move);
      ctx.restore();
    } else if (style === 'nest') {
      // encaixe: o contorno repetido pra dentro, uma cor sim outra não
      const step = clamp(S.cell * 0.42, 1.6 * u, Math.min(box.w, box.h) / 3);
      const lap = Math.min(24, Math.ceil(Math.min(box.w, box.h) / 2 / step));
      const other = look.fadeTo === 'next' ? lowOf(m)[0] : ink.bg;
      const slip = beat == null ? 0 : ((move * 2) % 1) * 2;
      ctx.save();
      go(trace);
      ctx.clip(rule(m));
      ctx.fillStyle = (lap + 1) % 2 ? other : c;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.lineJoin = 'miter';
      for (let i = lap + 2; i >= 0; i--) {
        const w = (i + slip - 1) * step;
        if (w <= 0) continue;
        ctx.strokeStyle = i % 2 ? c : other;
        ctx.lineWidth = w * 2;
        go(trace);
        ctx.stroke();
      }
      ctx.restore();
      if (!look.fadeTo || look.fadeTo === 'ground') (ctx.strokeStyle = c), (ctx.lineWidth = 1.6 * u), go(trace), ctx.stroke();
    } else {
      ctx.save();
      go(trace);
      ctx.clip(rule(m));
      if (style === 'lines') {
        // traços que engordam até a ponta do valor
        const step = Math.max(3 * u, S.cell * 0.55);
        const q = at || { dx: 0, dy: -1, half: ring.r1, cx: m.x, cy: m.y };
        ctx.fillStyle = c;
        if (ring) {
          for (let r = ring.r1; r > ring.r0; r -= step) {
            const k = clamp((r - ring.r0) / (ring.r1 - ring.r0), 0.08, 1);
            ctx.strokeStyle = c;
            ctx.lineWidth = step * (0.12 + 0.8 * k);
            ctx.beginPath();
            ctx.arc(m.x, m.y, Math.max(0.5, r - step / 2), 0, TAU);
            ctx.stroke();
          }
        } else {
          const cnt = Math.max(1, Math.round((q.half * 2) / step));
          const g = (q.half * 2) / cnt;
          const far = Math.hypot(box.w, box.h);
          ctx.translate(q.cx, q.cy);
          ctx.rotate(Math.atan2(q.dy, q.dx));
          for (let i = 0; i < cnt; i++) {
            const k = (i + 0.5) / cnt + (beat == null ? 0 : 0.18 * Math.sin((move * 2 - i / cnt) * TAU));
            const w = g * clamp(0.1 + 0.88 * k, 0.05, 0.98);
            ctx.fillRect(-q.half + i * g + (g - w) / 2, -far, w, far * 2);
          }
        }
      } else {
        // grão: pontinhos que se juntam até virar cor cheia
        const px = clamp(Math.round(S.cell * 0.11 * (S.scale || 1)), 1, 12);
        const list = grainOf(c, px);
        const q = at || { dx: 0, dy: -1, half: box.h / 2, cx: box.x + box.w / 2, cy: box.y + box.h / 2 };
        const N = clamp(Math.round((q.half * 2) / (2.5 * u)), 4, 40);
        const g = (q.half * 2) / N;
        const far = Math.hypot(box.w, box.h);
        const shift = beat == null ? 0 : Math.floor(beat * 24) * px * 37;
        const M = 1 / (S.scale || 1);
        if (ring) (q.half = (ring.r1 - ring.r0) / 2), (q.r = ring.r0);
        for (let i = 0; i < N; i++) {
          const k = clamp((i + 0.5) / N, 0, 0.999);
          const p = ctx.createPattern(list[Math.floor((0.06 + 0.93 * k) * GRAIN)], 'repeat');
          ctx.save();
          ctx.translate(q.cx, q.cy);
          if (!ring) ctx.rotate(Math.atan2(q.dy, q.dx));
          ctx.beginPath();
          if (ring) {
            const [a, b] = [ring.r0 + (i * (ring.r1 - ring.r0)) / N, ring.r0 + ((i + 1) * (ring.r1 - ring.r0)) / N + 0.5 * M];
            ctx.arc(m.x - q.cx, m.y - q.cy, b, 0, TAU);
            ctx.closePath();
            ctx.moveTo(m.x - q.cx + a, m.y - q.cy);
            ctx.arc(m.x - q.cx, m.y - q.cy, a, 0, TAU, true);
          } else ctx.rect(-q.half + i * g, -far, g + 0.5 * M, far * 2);
          ctx.restore();
          p.setTransform(new DOMMatrix([M, 0, 0, M, box.x + (shift % 960) * M, box.y + ((shift * 7) % 960) * M]));
          ctx.fillStyle = p;
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = a;
    return style;
  }
  /** Matéria em quadradinhos: dither, retícula, tricô e figura. A densidade segue o valor até a ponta. */
  /** A mesma imagem com um lado sumindo: l esquerda, t em cima, b embaixo. */
  function softEdge(c, side) {
    const s = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
    const g = s.getContext('2d');
    g.drawImage(c, 0, 0);
    const far = 0.16 * (side === 'l' ? s.width : s.height);
    const fade = side === 'l' ? g.createLinearGradient(0, 0, far, 0) : side === 't' ? g.createLinearGradient(0, 0, 0, far) : g.createLinearGradient(0, s.height, 0, s.height - far);
    for (let i = 0; i <= 6; i++) fade.addColorStop(i / 6, `rgba(0,0,0,${((i / 6) ** 2 * (3 - i / 3)).toFixed(3)})`);
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade;
    g.fillRect(0, 0, s.width, s.height);
    return s;
  }
  function field(m, e) {
    const c = paintField(svg ? m : { ...m, px: Math.min(m.px || 420, Math.max(40, Math.max(m.w, m.h) * (S.scale || 1) * 1.3)) }, svg ? 1.6 : 1, !svg && !!(S.quick || S.rush), svg ? '' : `${S.chart || ''}${Math.round(m.w)}x${Math.round(m.h)}`);
    ctx.globalAlpha = e * (m.see ?? 1);
    if (svg) ctx.picture(c.toDataURL('image/png'), m.x, m.y, m.w, m.h);
    else {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(c, m.x, m.y, m.w, m.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function optic(m, e) {
    const k = svg ? 2 : S.scale || 1;
    const c = renderOptic(m, m.w * k, m.h * k, ink.bg, light, !!S.quick, !!S.later);
    if (!c) return;
    const pic = m.soft ? softEdge(c, m.soft) : c;
    ctx.globalAlpha = e;
    if (svg) ctx.picture(pic.toDataURL('image/png'), m.x, m.y, m.w, m.h);
    else ctx.drawImage(pic, m.x, m.y, m.w, m.h);
  }
  function tiled(m, box, ring, style, at, c, move) {
    const [low, see] = lowOf(m);
    const deep = see ? blend(low, ink.bg, 0.62) : ink.bg;
    const bright = blend(c, light ? '#ffffff' : ink.fg, 0.55);
    const alive = beat == null ? 0 : 1;
    const k0 = look.fadeAt ?? 0;
    // onde o ponto está entre o pé (0) e a ponta (1)
    const far = ring ? Math.max(1, ring.r1 - ring.r0) : at.half * 2 || 1;
    const along = (x, y) => {
      const t = ring ? (Math.hypot(x - m.x, y - m.y) - ring.r0) / far : ((x - at.cx) * at.dx + (y - at.cy) * at.dy) / far + 0.5;
      return clamp(k0 + (1 - k0) * t + alive * 0.09 * Math.sin((move * 2 - t * 1.4 + (m.o || 0)) * TAU), 0, 1);
    };
    const thin = Math.min(box.w, box.h);
    const boxed = m.k === 'rect';
    if (style === 'figs') {
      // figuras do Kata: a peça é cortada em quadros, que abrem até a ponta
      const long = boxed && Math.max(box.w, box.h) > thin * 1.3;
      const side = long ? thin / Math.max(1, Math.round(thin / (S.cell * 3.2))) : clamp(S.cell * 2.2, 5 * u, Math.max(5 * u, thin));
      const flat = box.w >= box.h;
      const rows = Math.max(1, Math.round((flat ? box.h : box.w) / side));
      const n = Math.max(1, Math.round((flat ? box.w : box.h) / side));
      const w = Array.from({ length: n }, (_, i) => (long ? 0.45 + 1.1 * ((i + 0.5) / n) : 1) + alive * 0.3 * Math.sin((move + i / n) * TAU));
      const all = w.reduce((a, b) => a + b, 0);
      const back = long && ((flat && at.dx < 0) || (!flat && at.dy < 0));
      const some = figPool(look) || FIGURES;
      for (let j = 0; j < rows; j++) for (let i = 0, p = 0; i < n; p += w[i++]) {
        const [a, b] = [p / all, (p + w[i]) / all];
        const [s0, s1] = back ? [1 - b, 1 - a] : [a, b];
        const cut = flat ? [box.x + s0 * box.w, box.y + (j * box.h) / rows, (s1 - s0) * box.w, box.h / rows] : [box.x + (j * box.w) / rows, box.y + s0 * box.h, box.w / rows, (s1 - s0) * box.h];
        const t = along(cut[0] + cut[2] / 2, cut[1] + cut[3] / 2);
        const seed = Math.floor(Math.abs(Math.sin(i * 12.7 + j * 31.3 + (typeof m.c === 'number' ? m.c * 5.1 : 2)) * 9973));
        const swap = (i + j) % 2;
        figure(some[seed % some.length], ...cut, { v: 0.25 + 0.7 * t, t: alive ? move + i * 0.13 : null, ink: swap ? (see ? low : ink.bg) : c, ink2: swap ? c : deep, ground: swap ? c : see && t < 0.5 ? low === c ? deep : low : deep, lap: svg ? 0 : 0.4 / (S.scale || 1) });
      }
      return;
    }
    if (style === 'knit') {
      // tricô: cada ponto é um V, e a cor sobe pontilhada como num jacquard
      const w = clamp(S.cell * 0.5, 3.2 * u, Math.max(3.2 * u, boxed ? thin / 2 : thin / 3));
      const h = w * 0.8;
      const [nx, ny] = [Math.ceil(box.w / w), Math.ceil(box.h / h) + 1];
      ctx.fillStyle = blend(deep, '#000000', light ? 0 : 0.3);
      ctx.fillRect(box.x, box.y, box.w, box.h);
      const tones = [[], [], []];
      for (let j = -1; j < ny; j++) for (let i = 0; i < nx; i++) {
        const t = along(box.x + (i + 0.5) * w, box.y + (j + 0.5) * h);
        const d = BAYER8[(j + 8) % 8][i % 8];
        tones[t * 1.15 > d ? (t > 0.72 && (t - 0.72) * 2.4 > BAYER8[(i + 3) % 8][(j + 9) % 8] ? 2 : 1) : 0].push([box.x + i * w, box.y + j * h]);
      }
      [see ? low : blend(c, ink.bg, 0.7), c, bright].forEach((col, z) => {
        if (!tones[z].length) return;
        ctx.fillStyle = col;
        ctx.beginPath();
        for (const [x, y] of tones[z]) for (const s of [0, 1]) {
          const X = (q) => x + (s ? w - q : q);
          ctx.moveTo(X(w * 0.04), y);
          ctx.lineTo(X(w * 0.36), y + h * 0.12);
          ctx.lineTo(X(w * 0.485), y + h * 1.22);
          ctx.lineTo(X(w * 0.18), y + h * 0.92);
          if (svg) ctx.closePath(); // na tela o preenchimento fecha sozinho, e fechar milhares custa 2 s por quadro
        }
        ctx.fill();
      });
      return;
    }
    const q = clamp(style === 'bayer' ? S.cell * 0.3 : S.cell * 0.62, style === 'bayer' ? 2 * u : 3.4 * u, 60 * u);
    const s = boxed ? thin / Math.max(1, Math.round(thin / q)) : q;
    // fora do retângulo a malha é uma só na peça toda: vizinhos se encaixam
    const [ox, oy] = boxed ? [box.x, box.y] : [Math.floor(box.x / s) * s, Math.floor(box.y / s) * s];
    const [nx, ny] = [Math.ceil((box.x + box.w - ox) / s), Math.ceil((box.y + box.h - oy) / s)];
    const [gx, gy] = [Math.round(ox / s), Math.round(oy / s)];
    ctx.fillStyle = style === 'half' && see ? low : deep;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    if (style === 'half') {
      ctx.fillStyle = c;
      ctx.beginPath();
      for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) {
        const [x, y] = [ox + (i + (j % 2 ? 1 : 0.5)) * s, oy + (j + 0.5) * s];
        const r = s * (0.1 + 0.62 * along(x, y));
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
      return;
    }
    // dither de quatro tons: fundo, cor de baixo, a cor e o brilho
    const steps = [low, c, bright];
    const lap = svg ? 0 : 0.35 / (S.scale || 1);
    const runs = steps.map(() => []);
    for (let j = 0; j < ny; j++) {
      let [was, from] = [-1, 0];
      for (let i = 0; i <= nx; i++) {
        let z = -1;
        if (i < nx) {
          const t = along(ox + (i + 0.5) * s, oy + (j + 0.5) * s) * 2.62;
          const f = Math.floor(t);
          z = f - 1 + (t - f > BAYER8[(((j + gy) % 8) + 8) % 8][(((i + gx) % 8) + 8) % 8] ? 1 : 0);
          z = Math.min(z, 2);
        }
        if (z === was && i < nx) continue;
        if (was >= 0) runs[was].push([ox + from * s, oy + j * s, (i - from) * s + lap, s + lap]);
        [was, from] = [z, i];
      }
    }
    runs.forEach((l, z) => {
      if (!l.length) return;
      ctx.fillStyle = steps[z];
      ctx.beginPath();
      for (const r of l) ctx.rect(...r);
      ctx.fill();
    });
  }
  // forma redonda ou solta: um fio da própria cor fecha o contorno
  const outline = (m, trace) => {
    if (m.k === 'rect' || m.rim || m.edge) return;
    ctx.strokeStyle = colorOf(m.c);
    ctx.lineWidth = 4 * u;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    trace();
    ctx.stroke();
  };
  const hollow = (m, trace) => {
    ctx.fillStyle = ink.bg;
    ctx.beginPath();
    trace();
    ctx.fill();
    ctx.strokeStyle = colorOf(m.c);
    ctx.lineWidth = Math.max(2 * u, m.r * 0.32);
    ctx.beginPath();
    ctx.arc(m.x, m.y, Math.max(0.5, m.r - ctx.lineWidth / 2), 0, TAU);
    ctx.stroke();
    return 'flat';
  };
  /** Peças em volta do anel, cada uma virada pro centro. */
  const around = (m, trace, style, q) => {
    const a = ctx.globalAlpha;
    if (!(style === 'shapes' && S.ground)) ctx.globalAlpha = a * 0.22;
    ctx.fillStyle = colorOf(m.c);
    ctx.beginPath();
    trace();
    ctx.fill();
    ctx.globalAlpha = a;
    ctx.save();
    ctx.beginPath();
    trace();
    ctx.clip();
    const rows = Math.max(1, Math.round((q.r1 - q.r0) / S.cell));
    const s = (q.r1 - q.r0) / rows;
    for (let j = 0; j < rows; j++) {
      const r = q.r1 - (j + 0.5) * s;
      const all = Math.max(3, Math.round((TAU * (r + s * 0.1)) / s));
      const step = TAU / all;
      for (let i = 0; i * step < q.a1 - q.a0; i++) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(q.a0 + (i + 0.5) * step + Math.PI / 2);
        ctx.translate(-s / 2, -r - s / 2);
        cellArt(ctx, style, m.c, i % 8, j % 8, s);
        ctx.restore();
      }
    }
    ctx.restore();
    outline(m, trace);
    return style;
  };
  const enter = (o = 0) => (S.grow == null ? 1 : ease(clamp(S.grow * 1.6 - o * 0.6, 0, 1)));

  if (!S.clear && S.only !== 'text') (ctx.globalAlpha = 1), (ctx.fillStyle = ink.bg), ctx.fillRect(0, 0, W, H);
  if (S.only !== 'text' && look.back && look.back !== 'none') backdrop();
  const shades = new Map();
  const mixed = (a, b, k) => {
    const key = a + b + k;
    if (!shades.has(key)) shades.set(key, a === b ? a : blend(a, b, k));
    return shades.get(key);
  };
  // fora da faixa escolhida: quase some, mas continua no lugar
  const faint = (c) => (c == null ? c : mixed((special[c]?.[0] ?? colorOf(c)) || ink.fg, ink.bg, 0.84));
  const dimmed = (m) => ({ ...m, dim: false, c: faint(m.c), g: faint(m.g) });
  // onde duas peças se cruzam, as cores se somam: luz no escuro, tinta no claro
  const adds = look.adds && !S.clear ? (light ? 'multiply' : 'screen') : '';
  const put = (m, e) => {
    if (m.dim) m = dimmed(m);
    const mix = m.lit || (adds && ['rect', 'dot', 'arc', 'line', 'poly', 'loops', 'soft', 'fig'].includes(m.k) && !m.key && !special[m.c]);
    if (!mix) return put1(m, e);
    ctx.globalCompositeOperation = light ? 'multiply' : 'screen';
    put1(m, e);
    ctx.globalCompositeOperation = 'source-over';
  };
  const put1 = (m, e) => {
    if (m.k === 'lead') return lead(m, e);
    if (m.k === 'text') text(m, e);
    else if (m.k === 'rect') rect(m, e);
    else if (m.k === 'dot') dot(m, e);
    else if (m.k === 'arc') arc(m, e);
    else if (m.k === 'line') line(m, e);
    else if (m.k === 'poly' || m.k === 'loops') poly(m, e);
    else if (m.k === 'glyph') glyph(m, e, huge ? 2 : 0);
    else if (m.k === 'plate') (ctx.globalAlpha = e), (ctx.fillStyle = ink.bg), ctx.fillRect(m.x, m.y, m.w, m.h);
    else if (m.k === 'cell') cell(m, e);
    else if (m.k === 'tile') tile(m, e);
    else if (m.k === 'soft') soft(m, e);
    else if (m.k === 'fig') fig(m, e);
    else if (m.k === 'optic') optic(m, e);
    else if (m.k === 'field') field(m, e);
  };
  V3 = !!S.space;
  const V = S.space && S.only ? { ...S.space, order: S.space.order.filter(mine) } : S.space;
  // símbolo maior que a célula: primeiro todos os chãos, depois os símbolos
  const huge = !V && marks.some((m) => m.k === 'glyph' && (m.size > 1 || m.rot));
  if (huge) for (const m of marks) if (m.k === 'glyph') (S.grow == null || enter(m.o) > 0) && glyph(m, enter(m.o), 1);
  if (!V) {
    for (const m of marks) {
      const e = m.over ? 0 : enter(m.o);
      if (e > 0) put(m, e);
    }
  } else {
    // de perto a arte passa por trás do título
    const heads = () => marks.forEach((m) => m.head && !m.over && put(m, enter(m.o) || 0.001));
    if (!V.close) heads();
    const dark = (c, k) => {
      const key = c + k;
      if (!shades.has(key)) shades.set(key, blend(colorOf(c), S.wall || '#000000', k));
      return shades.get(key);
    };
    const low = colorOf(ink.ramp[0]);
    /** Uma parede: bloco escuro, degradê do valor mais baixo até o da peça, ou sumindo no fundo. */
    const wall = (w, c, h) => {
      const top = colorOf(c);
      ctx.globalAlpha = 1 - 0.82 * V.glass;
      const quad = (a, b) => {
        // a e b: de onde até onde na altura (0 embaixo, 1 em cima)
        const [p, q] = w.p;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1] - h * a);
        ctx.lineTo(q[0], q[1] - h * a);
        ctx.lineTo(q[0], q[1] - h * b);
        ctx.lineTo(p[0], p[1] - h * b);
        ctx.closePath();
        ctx.fill();
      };
      if (V.wall === 'block') {
        ctx.fillStyle = dark(c, w.side > 0 ? 0.3 + 0.2 * w.side : 0.3 - 0.16 * w.side);
        return quad(0, 1);
      }
      const end = V.wall === 'fade' ? ink.bg : low;
      // um lado um pouco mais apagado que o outro já dá o volume, sem preto
      const near = mixed(top, end, w.side > 0 ? 0.24 : 0.08);
      const foot = V.wall === 'fade' ? ink.bg : mixed(end, ink.bg, w.side > 0 ? 0.5 : 0.3);
      if (svg || h < 5) {
        const n = h < 5 ? 1 : 6;
        for (let i = 0; i < n; i++) (ctx.fillStyle = mixed(foot, near, Math.round(((i + 0.5) / n) * 12) / 12)), quad(i / n, (i + 1) / n);
        return;
      }
      const y = Math.min(w.p[0][1], w.p[1][1]);
      const g = ctx.createLinearGradient(0, y - h, 0, Math.max(w.p[0][1], w.p[1][1]));
      g.addColorStop(0, near);
      g.addColorStop(0.5, mixed(near, foot, 0.5));
      g.addColorStop(1, foot);
      ctx.fillStyle = g;
      quad(0, 1);
    };
    const stand = (m) => {
      const e = enter(m.o);
      if (e <= 0) return;
      if (m.dim) m = dimmed(m);
      const h = V.lift(m) * e;
      if (V.fog && V.solid(m)) {
        // névoa: o que é baixo se mistura com o fundo
        const f = Math.round(V.fog * (1 - V.high(m)) * 20) / 20;
        if (f > 0) m = m.k === 'glyph' || m.solid ? { ...m, c: mixed(colorOf(m.c === 'soft' ? 0 : m.c), ink.bg, f), g: m.g == null ? null : mixed(colorOf(m.g), ink.bg, f) } : { ...m, fade: (m.fade ?? 1) * (1 - f) };
      }
      if (h > 0.4 && V.solid(m)) {
        // coluna sem chão ganha um, senão o desenho boiaria
        if (m.k === 'glyph' && V.wall !== 'none') m = { ...m, bed: true, g: m.g ?? mixed(colorOf(m.c), ink.bg, 0.72) };
        const c = m.k === 'glyph' ? m.g : m.c;
        ctx.globalAlpha = 1;
        if (V.wall !== 'none') for (const w of wallsOf(outlineOf(m, m.k === 'glyph' ? 1 : e), V.go, h)) wall(w, m.k === 'glyph' ? m.c : c, h);
        ctx.globalAlpha = 1;
      } else if (h > 0.4 && m.k === 'line' && V.wall !== 'none') {
        // linha vira cortina até o chão
        ctx.globalAlpha = 0.3 * e;
        ctx.fillStyle = colorOf(m.c);
        for (let i = 1; i < m.p.length; i++) {
          const [a, b] = [V.go(...m.p[i - 1]), V.go(...m.p[i])];
          ctx.beginPath();
          ctx.moveTo(...a);
          ctx.lineTo(...b);
          ctx.lineTo(b[0], b[1] - h);
          ctx.lineTo(a[0], a[1] - h);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.save();
      ctx.translate(0, -h);
      ctx.transform(...V.M);
      if (V.glass && V.solid(m)) {
        // vidro: o topo deixa ver o que está atrás e a borda acende
        const p = outlineOf(m);
        ctx.beginPath();
        p.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
        ctx.closePath();
        ctx.fillStyle = colorOf(m.k === 'glyph' && m.g != null ? m.g : m.c);
        ctx.globalAlpha = 1 - 0.78 * V.glass;
        ctx.fill();
        ctx.globalAlpha = 0.35 + 0.65 * V.glass;
        ctx.strokeStyle = colorOf(m.c);
        ctx.lineWidth = 1.6 * u;
        ctx.stroke();
        if (m.k === 'glyph' && m.kind !== 'full') put({ ...m, bed: false, g: null, see: 1 - 0.35 * V.glass }, 1);
        ctx.restore();
        return;
      }
      put(m, m.k === 'glyph' ? 1 : e);
      ctx.restore();
    };
    if (!V.blur || svg) V.order.forEach(stand);
    else deep(stand);
    if (V.close) heads();
  }
  wire();
  ctx.globalAlpha = 1;

  /** Foco de câmera: do fundo pra frente em faixas, cada uma mais ou menos desfocada. */
  function deep(stand) {
    const list = V.order;
    const N = 7;
    const real = ctx;
    const [w, h] = [real.canvas.width, real.canvas.height];
    const T = real.getTransform();
    const make = (a, b) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(a)), height: Math.max(1, Math.round(b)) });
    const solid = list.filter((m) => V.solid(m) || m.k === 'line');
    const rest = list.filter((m) => !(V.solid(m) || m.k === 'line'));
    rest.filter((m) => !(m.on !== undefined || m.plate)).forEach(stand);
    for (let i = 0; i < N; i++) {
      const part = solid.slice(Math.floor((i * solid.length) / N), Math.floor(((i + 1) * solid.length) / N));
      if (!part.length) continue;
      const px = V.blur * Math.abs((i + 0.5) / N - V.focus) * T.a;
      if (px < 0.7) {
        part.forEach(stand);
        continue;
      }
      const layer = make(w, h);
      ctx = layer.getContext('2d');
      ctx.setTransform(T);
      part.forEach(stand);
      ctx = real;
      // encolher e esticar borra igual em todo navegador
      let k = layer;
      for (let s = px; s > 1; s /= 2) {
        const c = make(k.width / 2, k.height / 2);
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(k, 0, 0, c.width, c.height);
        k = c;
      }
      while (k.width < w / 2) {
        const c = make(Math.min(w, k.width * 2), Math.min(h, k.height * 2));
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(k, 0, 0, c.width, c.height);
        k = c;
      }
      real.save();
      real.setTransform(1, 0, 0, 1, 0, 0);
      real.globalAlpha = 1;
      real.drawImage(k, 0, 0, w, h);
      real.restore();
    }
    rest.filter((m) => m.on !== undefined || m.plate).forEach(stand);
  }
  /** Uma luz redonda que some na beirada. */
  function soft(m, e) {
    const r = m.r * (0.5 + 0.5 * e);
    if (r < 0.5) return;
    const c = colorOf(m.c);
    const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r);
    g.addColorStop(0, rgba(c, 1));
    g.addColorStop(0.35, rgba(c, 0.5));
    g.addColorStop(1, rgba(c, 0));
    ctx.globalAlpha = (m.see ?? 0.6) * e;
    ctx.fillStyle = g;
    ctx.fillRect(m.x - r, m.y - r, r * 2, r * 2);
  }
  /** Figura elástica: se refaz no tamanho que a célula der. */
  function fig(m, e) {
    let { x, y, w, h } = m;
    if (e < 1) (x += (w * (1 - e)) / 2), (y += (h * (1 - e)) / 2), (w *= e), (h *= e);
    ctx.globalAlpha = m.see ?? 1;
    figure(m.kind, x, y, w, h, { v: m.v, t: m.t, n: m.n, ink: colorOf(m.c), ink2: colorOf(m.c2 ?? 'bg'), ground: m.g == null ? null : colorOf(m.g), shape: m.shape, lap: svg ? 0 : 0.6 / (S.scale || 1) }, m.rot || 0, m.size ?? 1);
  }
  /** Uma figura no lugar dela, com o tamanho e o giro que a pessoa deu. Nunca sai da própria casa. */
  function figure(kind, x, y, w, h, o, rot = 0, size = 1) {
    const form = formsNow()?.[figForm(kind)];
    const kata = kind.startsWith('k:');
    if (!kata && !form && !rot && size === 1) return drawFigure(ctx, kind, x, y, w, h, o);
    if (o.ground) (ctx.fillStyle = o.ground), ctx.fillRect(x, y, w + o.lap, h + o.lap);
    const [cx, cy] = [x + w / 2, y + h / 2];
    const see = ctx.globalAlpha;
    const quarter = Math.abs(rot % 180) === 90;
    const [a, b] = quarter ? [h * size, w * size] : [w * size, h * size]; // de lado, enche a casa do mesmo jeito
    ctx.save();
    // recorta só quem pode sair da casa: a borda do recorte deixa um fio entre cores iguais
    if (size > 1 || rot % 90 || form) (ctx.beginPath(), ctx.rect(x, y, w + o.lap, h + o.lap), ctx.clip());
    ctx.translate(cx, cy);
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    if (kata) {
      if (Math.min(a, b) > 0.6) ctx.scale(1, b / a), drawVideoShape(ctx, kind.slice(2), 'tl', 0, 0, a, 1, o.ink);
    } else if (form) {
      ctx.globalAlpha = (see * formValue(figForm(kind), form, 'see')) / 100;
      for (const q of formMatrices(figForm(kind), form)) {
        ctx.save();
        ctx.transform(q[0], (q[1] * b) / a, (q[2] * a) / b, q[3], q[4] * a, q[5] * b);
        drawFigure(ctx, kind, -a / 2, -b / 2, a, b, { ...o, ground: null });
        ctx.restore();
      }
    } else drawFigure(ctx, kind, -a / 2, -b / 2, a, b, { ...o, ground: null });
    ctx.restore();
    ctx.globalAlpha = see;
  }
  function backdrop() {
    const s = 46 * u * (look.backSize || 1);
    const c = blend(ink.bg, ink.fg, light ? 0.2 : 0.17);
    const move = beat == null ? 0 : beat;
    ctx.save();
    ctx.globalAlpha = 1;
    if (look.back === 'haze') {
      // manchas de luz do tema, longe uma da outra
      ink.list.slice(0, 4).forEach((k, i) => {
        const a = (i / Math.min(4, n) + move) * TAU;
        soft({ x: W * (0.5 + 0.38 * Math.cos(a + i)), y: H * (0.5 + 0.4 * Math.sin(a * 1 + i * 2.1)), r: Math.max(W, H) * 0.5 * (look.backSize || 1), c: k, see: light ? 0.3 : 0.26 }, 1);
      });
    } else {
      const [nx, ny] = [Math.floor(W / s), Math.floor(H / s)];
      const [ox, oy] = [(W - nx * s) / 2, (H - ny * s) / 2];
      ctx.fillStyle = c;
      const w = 1.4 * u;
      if (look.back === 'grid' || look.back === 'lines') {
        if (look.back === 'grid') for (let i = 0; i <= nx; i++) ctx.fillRect(ox + i * s - w / 2, 0, w, H);
        for (let j = 0; j <= ny; j++) ctx.fillRect(0, oy + j * s - w / 2, W, w);
      } else for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const [x, y] = [ox + i * s, oy + j * s];
        if (look.back === 'dots') ctx.fillRect(x - w, y - w, w * 2, w * 2);
        else ctx.fillRect(x - s * 0.1, y - w / 2, s * 0.2, w), ctx.fillRect(x - w / 2, y - s * 0.1, w, s * 0.2);
      }
    }
    ctx.restore();
  }
  function text(m, e) {
    if (V3 && m.gone) return;
    const s = m.s;
    const type = m.f || (m.role === 'title' && S.titleFont ? S.titleFont : S.font);
    ctx.font = `${m.w || 500} ${s}px ${type}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(m.gap || 0) * s}px`;
    ctx.textAlign = { l: 'left', c: 'center', r: 'right' }[m.al || 'l'];
    ctx.textBaseline = 'alphabetic';
    const y = m.b === 't' ? s * 0.76 : m.b === 'm' ? s * 0.35 : -s * 0.12;
    const [col, al] = special[m.c] || (m.c != null ? [colorOf(m.c), 1] : special.fg);
    ctx.save();
    ctx.translate(m.x, m.y);
    if (m.rot) ctx.rotate(m.rot);
    if (m.on !== undefined || m.plate) {
      const under = m.on !== undefined ? styleOf(m.on) : 'flat';
      const calm = under === 'fade' || under === 'gel';
      const c = m.on === undefined ? ink.bg : under === 'gel' ? blend(ink.bg, colorOf(m.on), light ? 0.5 : 0.4) : under === 'fade' ? blend(lowOf({ c: m.on })[0], colorOf(m.on), 0.62) : colorOf(m.on);
      const lit = m.on === undefined ? ink.fg : [ink.bg, ink.fg, '#0a0a0a', '#f4efe4'].reduce((a, b) => (contrastRatio(b, c) > contrastRatio(a, c) * (a === ink.bg ? 1.6 : 1) ? b : a));
      if (m.plate || (under !== 'flat' && !calm)) {
        // letra em cima de textura ganha uma etiqueta lisa atrás
        const w = S.measure(m.t, s, m.w || 500, m.role, m.f) + (m.gap || 0) * s * m.t.length;
        const p = s * 0.28;
        const x = m.al === 'c' ? -w / 2 : m.al === 'r' ? -w : 0;
        ctx.globalAlpha = e;
        ctx.fillStyle = c;
        ctx.fillRect(x - p, y - s * 0.78 - p * 0.6, w + p * 2, s * 1.0 + p * 0.9);
      }
      ctx.fillStyle = lit;
      ctx.globalAlpha = e;
    } else {
      ctx.fillStyle = col;
      ctx.globalAlpha = al * e;
    }
    if (m.halo || (V3 && m.lit)) {
      // contorno da cor do fundo: lê em cima do mapa sem tapar o mapa
      const paint = ctx.fillStyle;
      ctx.strokeStyle = ink.bg;
      ctx.lineWidth = s * 0.26;
      ctx.lineJoin = 'round';
      ctx.globalAlpha = e;
      ctx.strokeText(m.t, 0, y);
      ctx.fillStyle = paint;
      ctx.globalAlpha = al * e;
    }
    ctx.fillText(m.t, 0, y);
    ctx.restore();
  }
  function rect(m, e) {
    let { x, y, w, h } = m;
    const box = { x, y, w, h };
    if (m.from === 'l') w *= e;
    else if (m.from === 'r') (x += w * (1 - e)), (w *= e);
    else if (m.from === 't') h *= e;
    else if (m.from === 'b') (y += h * (1 - e)), (h *= e);
    else if (m.from === 'c') (x += (w * (1 - e)) / 2), (y += (h * (1 - e)) / 2), (w *= e), (h *= e);
    if (w <= 0 || h <= 0) return;
    if (m.from === 'r') box.x = m.x + m.w - Math.ceil(m.w / Math.min(m.w, m.h)) * Math.min(m.w, m.h);
    if (m.from === 'b') box.y = m.y + m.h - Math.ceil(m.h / Math.min(m.w, m.h)) * Math.min(m.w, m.h);
    if (box.x !== m.x) (box.w += m.x - box.x), 0;
    if (box.y !== m.y) (box.h += m.y - box.y), 0;
    if (m.mirror) box.x = m.x + m.w / 2 - Math.ceil(m.w / 2 / m.h) * m.h, (box.w = (m.x + m.w / 2 - box.x) * 2);
    const r = m.solid || m.key ? 0 : (S.round || 0) * (Math.min(m.w, m.h) / 2);
    const R = Math.min(r, w / 2, h / 2);
    const on = m.block || m.mirror || m.stack ? 'tlbr' : m.cap || '';
    const c = on === 'tlbr' ? [R, R, R, R] : on === 'r' ? [0, R, R, 0] : on === 'l' ? [R, 0, 0, R] : on === 't' ? [R, R, 0, 0] : on === 'b' ? [0, 0, R, R] : [0, 0, 0, 0];
    paint(m, () => {
      if (!R || !on) return ctx.rect(x, y, w, h);
      const q = 0.5523;
      ctx.moveTo(x + c[0], y);
      ctx.lineTo(x + w - c[1], y);
      if (c[1]) ctx.bezierCurveTo(x + w - c[1] * (1 - q), y, x + w, y + c[1] * (1 - q), x + w, y + c[1]);
      ctx.lineTo(x + w, y + h - c[2]);
      if (c[2]) ctx.bezierCurveTo(x + w, y + h - c[2] * (1 - q), x + w - c[2] * (1 - q), y + h, x + w - c[2], y + h);
      ctx.lineTo(x + c[3], y + h);
      if (c[3]) ctx.bezierCurveTo(x + c[3] * (1 - q), y + h, x, y + h - c[3] * (1 - q), x, y + h - c[3]);
      ctx.lineTo(x, y + c[0]);
      if (c[0]) ctx.bezierCurveTo(x, y + c[0] * (1 - q), x + c[0] * (1 - q), y, x + c[0], y);
      ctx.closePath();
    }, box);
  }
  function dot(m, e) {
    const r = m.r * e;
    if (r <= 0) return;
    if (m.ring && !S.clear) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink.bg;
      ctx.beginPath();
      ctx.arc(m.x, m.y, r + 2.5 * u, 0, TAU);
      ctx.fill();
    }
    if (typeof m.rim === 'number') {
      ctx.globalAlpha = 1;
      ctx.fillStyle = colorOf(m.rim);
      ctx.beginPath();
      ctx.arc(m.x, m.y, r * 1.7, 0, TAU);
      ctx.fill();
    }
    const box = { x: m.x - m.r, y: m.y - m.r, w: m.r * 2, h: m.r * 2 };
    paint(m, () => ctx.arc(m.x, m.y, r, 0, TAU), box);
  }
  function arc(m, e) {
    // ângulo 0 em cima, sentido do relógio (raw: já vem no do canvas)
    const off = m.raw ? 0 : -Math.PI / 2;
    const pad = Math.min(m.pad || 0, (m.a1 - m.a0) * 0.4);
    const a0 = m.a0 + pad / 2 + off;
    const a1 = a0 + (m.a1 - m.a0 - pad) * e;
    if (a1 - a0 < 1e-5) return;
    const whole = a1 - a0 > TAU - 1e-4;
    paint(m, () => {
      if (whole) {
        ctx.arc(m.x, m.y, m.r1, a0, a0 + TAU);
        ctx.closePath();
        if (m.r0 > 0.5) (ctx.moveTo(m.x + m.r0 * Math.cos(a0), m.y + m.r0 * Math.sin(a0)), ctx.arc(m.x, m.y, m.r0, a0, a0 - TAU, true), ctx.closePath());
        return;
      }
      ctx.moveTo(m.x + m.r1 * Math.cos(a0), m.y + m.r1 * Math.sin(a0));
      ctx.arc(m.x, m.y, m.r1, a0, a1);
      if (m.r0 > 0.5) (ctx.lineTo(m.x + m.r0 * Math.cos(a1), m.y + m.r0 * Math.sin(a1)), ctx.arc(m.x, m.y, m.r0, a1, a0, true));
      else ctx.lineTo(m.x, m.y);
      ctx.closePath();
    }, { x: m.x - m.r1, y: m.y - m.r1, w: m.r1 * 2, h: m.r1 * 2 }, { r0: m.r0, r1: m.r1, a0, a1 });
  }
  function line(m, e) {
    const s = special[m.c];
    ctx.globalAlpha = (s ? s[1] : 1) * (m.see ?? 1);
    if (m.c2 != null && !s) {
      const g = ctx.createLinearGradient(...m.p[0], ...m.p.at(-1));
      g.addColorStop(0, rgba(colorOf(m.c), m.see0 ?? 1));
      g.addColorStop(1, rgba(colorOf(m.c2), m.see1 ?? 1));
      ctx.strokeStyle = g;
    } else ctx.strokeStyle = s ? s[0] : colorOf(m.c);
    ctx.lineWidth = m.w;
    ctx.lineJoin = m.sharp ? 'miter' : 'round';
    ctx.lineCap = m.flat || m.sharp ? 'butt' : 'round';
    // sem cor nova: a segunda volta de linhas é tracejada
    const turn = m.dash && !s ? Math.floor(m.c / n) : 0;
    if (m.dashed) ctx.setLineDash([m.w * 3, m.w * 2.6]);
    if (m.dots) {
      ctx.setLineDash(m.dots === 'dot' ? [0.01, m.w * 2.1] : [m.w * 3.2, m.w * 2.4]);
      ctx.lineCap = m.dots === 'dot' ? 'round' : 'butt';
    }
    if (turn) ctx.setLineDash(turn % 2 ? [m.w * 1.6, m.w * 2.2] : [m.w * 5, m.w * 2.2]);
    ctx.beginPath();
    let left = Infinity;
    if (e < 1 && m.from) {
      left = 0;
      for (let i = 1; i < m.p.length; i++) left += Math.hypot(m.p[i][0] - m.p[i - 1][0], m.p[i][1] - m.p[i - 1][1]);
      left *= e;
    }
    ctx.moveTo(...m.p[0]);
    for (let i = 1; i < m.p.length && left > 0; i++) {
      const [a, b] = [m.p[i - 1], m.p[i]];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = d > left ? left / d : 1;
      ctx.lineTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      left -= d;
    }
    ctx.stroke();
    if (turn || m.dashed || m.dots) ctx.setLineDash([]);
  }
  /** As ligações por cima da arte, e a letra que elas cruzarem volta por cima delas. */
  function wire() {
    const list = marks.filter((m) => m.over);
    if (!list.length) return;
    const all = [];
    for (const m of list) all.push(...(lead(m, enter(m.o) || 0.001) || []));
    if (V) return;
    const hits = (b, [p, q]) => {
      for (let i = 0; i <= 24; i++) {
        const [x, y] = [p[0] + ((q[0] - p[0]) * i) / 24, p[1] + ((q[1] - p[1]) * i) / 24];
        if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true;
      }
      return false;
    };
    for (const m of marks) {
      if (m.k !== 'text' || m.rot || m.on !== undefined) continue;
      const w = S.measure(m.t, m.s, m.w || 500);
      const x = m.x - (m.al === 'c' ? w / 2 : m.al === 'r' ? w : 0);
      const y = m.y + (m.b === 't' ? 0 : m.b === 'm' ? -m.s * 0.45 : -m.s * 0.9);
      const box = [x - m.s * 0.2, y - m.s * 0.1, x + w + m.s * 0.2, y + m.s];
      if (!all.some((p) => hits(box, p))) continue;
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink.bg;
      ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      put(m, enter(m.o) || 0.001);
    }
  }
  /** Linha de uma peça até a caixa que fala dela. Em 3D ela acha o topo da peça. */
  function lead(m, e) {
    const spot = (of) => {
      const [x, y] = heartOf(of);
      if (!V) return [x, y];
      const [a, b] = V.go(x, y);
      return [a, b - V.lift(of)];
    };
    const [x, y] = spot(m.of);
    const color = m.c === 'fg' ? ink.fg : colorOf(m.c);
    let path;
    if (m.cross) path = [[[m.cross.x, y], [m.cross.x + m.cross.w, y]], [[x, m.cross.y], [x, m.cross.y + m.cross.h]]];
    else if (m.of2) path = [[[x, y], spot(m.of2)]];
    else {
      const [tx, ty] = m.to;
      const [dx, dy] = [tx - x, ty - y];
      const k = Math.min(Math.abs(dx), Math.abs(dy));
      const B = m.main;
      // sai a 45 graus e termina reto, sem cruzar por cima da caixa
      void k;
      if (m.way === 'x') {
        // o que passa por cima dos painéis de baixo desce pelo vão, na sua pista
        const lane = Math.max(x, B.x + B.w + m.lane);
        const ey = ty > B.y - 24 * u && ty < B.y + B.h + 24 * u ? ty : clamp(ty, B.y, B.y + B.h);
        const d = Math.min(Math.abs(ey - y), Math.max(0, lane - x));
        const ye = y + Math.sign(ey - y) * d;
        path = [[[x, y], [x + d, ye], [lane, ye], [lane, ty], [tx, ty], ...(m.then || [])]];
      } else {
        const lane = Math.max(y, B.y + B.h + m.lane);
        const d = Math.min(Math.abs(tx - x), Math.max(0, lane - y));
        const xe = x + Math.sign(tx - x) * d;
        path = [[[x, y], [xe, y + d], [xe, lane], [tx, lane], [tx, ty], ...(m.then || [])]];
      }
    }
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    for (const [w, c] of [[m.w * 3.4, ink.bg], [m.w, ink.fg]]) {
      ctx.globalAlpha = (w > m.w ? 0.72 : 1) * Math.min(1, e);
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      if (m.dashed && w === m.w) ctx.setLineDash([m.w * 3, m.w * 2.6]);
      for (const p of path) {
        ctx.beginPath();
        p.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    const cuts = path.flatMap((p) => p.slice(1).flatMap((q, i) => {
      // pedaços curtos, pra conferir quem está embaixo
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[i][0], q[1] - p[i][1]) / (60 * u)));
      return Array.from({ length: n }, (_, z) => [[p[i][0] + ((q[0] - p[i][0]) * z) / n, p[i][1] + ((q[1] - p[i][1]) * z) / n], [p[i][0] + ((q[0] - p[i][0]) * (z + 1)) / n, p[i][1] + ((q[1] - p[i][1]) * (z + 1)) / n]]);
    }));
    if (!m.r) return cuts;
    // a mira
    const r = m.r;
    ctx.globalAlpha = 1;
    for (const [w, c] of [[m.w * 3.6, ink.bg], [m.w * 1.3, ink.fg]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      if (m.hud) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) (ctx.moveTo(x + a * r, y + b * r * 0.4), ctx.lineTo(x + a * r, y + b * r), ctx.lineTo(x + a * r * 0.4, y + b * r));
      else ctx.arc(x, y, r * 0.8, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6);
    return cuts;
  }
  function poly(m, e) {
    const loops = m.k === 'loops' ? m.p : [m.p];
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (const l of loops) for (const [x, y] of l) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
    const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const trace = () => {
      for (const l of loops) {
        l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      }
    };
    ctx.save();
    if (e < 1) {
      if (m.from === 'l') {
        ctx.beginPath();
        ctx.rect(x0 - 2, y0 - 2, (x1 - x0 + 4) * e, y1 - y0 + 4);
        ctx.clip();
      } else {
        const [cx, cy] = [m.cx ?? (x0 + x1) / 2, m.from === 'b' ? y1 : m.cy ?? (y0 + y1) / 2];
        ctx.translate(cx, cy);
        ctx.scale(m.from === 'b' ? 1 : e, e);
        ctx.translate(-cx, -cy);
      }
    }
    // camadas do relevo se apoiam na mesma grade
    if (m.band !== undefined) Object.assign(box, snapTo(box, S.cell));
    // o de trás não pode vazar por baixo da textura
    if (m.rim || m.band || m.back) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink.bg;
      ctx.beginPath();
      trace();
      ctx.fill('evenodd');
    }
    paint(m, trace, box);
    if (m.rim || m.edge) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = m.edge ? colorOf(m.c) : ink.bg;
      ctx.lineWidth = (m.edge ? 5 : 4) * u;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      trace();
      ctx.stroke();
    }
    ctx.restore();
  }
  /** Letra pequena sai de uma folha de carimbos: escrever milhares por quadro trava. */
  function letter(t, col, cx, cy, h) {
    if (svg || h * (S.scale || 1) > CUT * 0.7) return false;
    if (!sheet || sheet.font !== S.font) {
      const el = typeof document === 'undefined' ? null : document.createElement('canvas');
      // com a fonte ainda chegando, o carimbo sairia com a letra errada
      if (!el || document.fonts?.check(`700 20px ${S.font}`) === false) return false;
      el.width = el.height = CUT * 16;
      sheet = { el, g: el.getContext('2d'), at: new Map(), font: S.font };
    }
    const key = t + col;
    let i = sheet.at.get(key);
    if (i === undefined) {
      if (sheet.at.size >= 256) return false;
      i = sheet.at.size;
      sheet.at.set(key, i);
      const { g } = sheet;
      g.fillStyle = col;
      g.font = `700 ${CUT * 0.7 * 1.18}px ${S.font}`;
      g.textAlign = 'center';
      g.fillText(t, ((i % 16) + 0.5) * CUT, (Math.floor(i / 16) + 0.5) * CUT + CUT * 0.7 * 0.41);
    }
    const s = h / 0.7;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(sheet.el, (i % 16) * CUT, Math.floor(i / 16) * CUT, CUT, CUT, cx - s / 2, cy - s / 2, s, s);
    return true;
  }
  /** Um ponto da trama: tudo cabe na caixa e encosta no vizinho. */
  function glyph(m, e, part = 0) {
    let { kind } = m;
    // qualquer forma do catálogo do Kata serve de símbolo
    let own = null;
    if (kind.startsWith('k:')) (own = kind.slice(2)), (kind = 'kata0');
    else if (TWIN[kind] && m.mine && formOf(TWIN[kind])) (own = TWIN[kind]), (kind = 'kata0');
    let { x, y, w, h } = m;
    const col = m.c === 'soft' ? special.soft[0] : colorOf(m.c);
    const lap = m.alone ? 0 : svg ? 0.15 : 1 / (S.scale || 1); // some com o fio entre células vizinhas
    ctx.globalAlpha = 1;
    if (part !== 2 && m.bed && m.g != null && (kind !== 'full' || m.size !== 1 || m.rot)) {
      ctx.fillStyle = colorOf(m.g);
      ctx.fillRect(x + (w * (1 - e)) / 2, y + (h * (1 - e)) / 2, w * e + lap, h * e + lap);
    }
    const z = e * (m.size ?? 1);
    if (part === 1) return;
    if (z !== 1) (x += (w * (1 - z)) / 2), (y += (h * (1 - z)) / 2), (w *= z), (h *= z);
    if (w < 0.3 || h < 0.3) return;
    const [cx, cy] = [x + w / 2, y + h / 2];
    // ajuste da pessoa num símbolo que não é do catálogo
    const form = !m.formed && !own && formsNow()?.['s:' + kind];
    if (form) {
      const see = formValue('s:' + kind, form, 'see') / 100;
      for (const q of formMatrices('s:' + kind, form)) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.transform(q[0], (q[1] * h) / w, (q[2] * w) / h, q[3], q[4] * w, q[5] * h);
        ctx.translate(-cx, -cy);
        glyph({ ...m, x, y, w, h, size: 1, formed: true, see: (m.see ?? 1) * see }, 1, 2);
        ctx.restore();
      }
      return;
    }
    if (m.rot) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(m.rot);
      ctx.translate(-cx, -cy);
      glyph({ ...m, rot: 0 }, e, 2);
      ctx.restore();
      return;
    }
    const back = m.bed && m.g != null ? colorOf(m.g) : ink.bg;
    const at = (a, b, c, d) => ctx.fillRect(x + a * w, y + b * h, c * w + (a + c > 0.999 ? lap : 0), d * h + (b + d > 0.999 ? lap : 0));
    const round = (r) => {
      ctx.beginPath();
      if (Math.abs(w - h) < 0.02 * w || !ctx.ellipse) ctx.arc(cx, cy, Math.min(w, h) * r, 0, TAU);
      else ctx.ellipse(cx, cy, w * r, h * r, 0, 0, TAU);
      ctx.fill();
    };
    // anel vazado de verdade: o que está atrás aparece no furo
    const hoop = (...rs) => {
      ctx.beginPath();
      rs.forEach((r, i) => {
        ctx.moveTo(cx + w * r, cy);
        if (Math.abs(w - h) < 0.02 * w || !ctx.ellipse) ctx.arc(cx, cy, Math.min(w, h) * r, 0, TAU, i % 2 === 1);
        else ctx.ellipse(cx, cy, w * r, h * r, 0, 0, TAU, i % 2 === 1);
        ctx.closePath();
      });
      ctx.fill();
    };
    ctx.fillStyle = col;
    if (m.see != null) ctx.globalAlpha = clamp(m.see, 0, 1);
    if (kind.startsWith('kata')) {
      ctx.save();
      ctx.translate(cx, cy);
      if (h !== w) ctx.scale(1, h / w);
      const [i, j] = [Math.round(m.x / m.w), Math.round(m.y / m.h)];
      drawVideoShape(ctx, own || shapes[+kind[4] % shapes.length], CORNER[(m.turn ?? (own ? 0 : i * 7 + j * 5 + i * j)) % 4], 0, 0, w, 1, col);
      ctx.restore();
    } else if (kind === 'full') at(0, 0, 1, 1);
    else if (kind.startsWith('star')) {
      // estrela que ganha braço conforme o valor
      const arms = [2, 3, 4, 6][+kind[4]];
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < arms; i++) {
        ctx.fillRect(-w * 0.47, -h * 0.075, w * 0.94, h * 0.15);
        ctx.rotate(Math.PI / arms);
      }
      ctx.restore();
    } else if (kind.startsWith('step')) {
      const k = +kind[4] + 1;
      for (let i = 0; i < k; i++) at(i / k, 1 - (i + 1) / k, 1 / k + 0.01, (i + 1) / k);
    } else if (kind.startsWith('leaf')) {
      // folha: dois cantos redondos
      const r = Math.min(w, h) * [0.5, 0.5, 0.36, 0.2][+kind[4]];
      const s = [0.45, 0.7, 0.86, 1][+kind[4]];
      ctx.save();
      ctx.translate(cx, cy);
      if ((Math.round(m.x / m.w) + Math.round(m.y / m.h)) % 2) ctx.scale(-1, 1);
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w / 2 - r, -h / 2);
      ctx.quadraticCurveTo ? ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r) : ctx.lineTo(w / 2, -h / 2 + r);
      ctx.lineTo(w / 2, h / 2);
      ctx.lineTo(-w / 2 + r, h / 2);
      ctx.quadraticCurveTo ? ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r) : ctx.lineTo(-w / 2, h / 2 - r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (kind.startsWith('a:') && letter(kind.slice(2), col, cx, cy, h)) {
      // já carimbada
    } else if (kind.startsWith('a:')) {
      ctx.font = `700 ${h * 1.18}px ${S.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(kind.slice(2), cx, cy + h * 0.41);
    } else if (kind === 'digit') {
      ctx.font = `700 ${h * 1.02}px ${S.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(m.digit ?? 0), cx, y + h * 0.86);
    }
    else if (kind === 'disc') round(0.47);
    else if (kind === 'dot') round(0.26);
    else if (kind === 'speck') (ctx.globalAlpha = 0.34 * (m.see ?? 1)), round(0.09);
    else if (kind === 'ring') hoop(0.46, 0.25);
    else if (kind === 'eye') hoop(0.47, 0.33, 0.17);
    else if (kind === 'nestdot') round(0.47), (ctx.fillStyle = colorOf(m.c2 ?? m.c + 1)), round(0.22);
    else if (kind === 'bit') at(0.3, 0.3, 0.4, 0.4);
    else if (kind === 'frame') at(0, 0, 1, 0.26), at(0, 0.74, 1, 0.26), at(0, 0, 0.26, 1), at(0.74, 0, 0.26, 1);
    else if (kind === 'nest') at(0, 0, 1, 0.17), at(0, 0.83, 1, 0.17), at(0, 0, 0.17, 1), at(0.83, 0, 0.17, 1), at(0.33, 0.33, 0.34, 0.34);
    else if (kind === 'plus') at(0.36, 0.06, 0.28, 0.88), at(0.06, 0.36, 0.88, 0.28);
    else if (kind === 'dash') m.turn % 2 ? at(0.34, 0, 0.32, 1) : at(0, 0.34, 1, 0.32);
    else if (kind === 'bars') for (let i = 0; i < 3; i++) m.turn % 2 ? at((i * 2 + 0.5) / 6, 0, 1 / 6, 1) : at(0, (i * 2 + 0.5) / 6, 1, 1 / 6);
    else if (kind === 'check') at(0, 0, 0.5, 0.5), at(0.5, 0.5, 0.5, 0.5);
    else if (kind === 'quarter') {
      const [px, py, a] = [[x, y, 0], [x + w, y, 0.25], [x + w, y + h, 0.5], [x, y + h, 0.75]][(m.turn || 0) % 4];
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, Math.min(w, h), a * TAU, (a + 0.25) * TAU);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'diamond' || kind === 'dropup' || kind === 'dropdown') {
      const up = kind === 'dropup';
      const path = () => {
        ctx.beginPath();
        if (kind === 'diamond') ctx.moveTo(cx, y), ctx.lineTo(x + w, cy), ctx.lineTo(cx, y + h), ctx.lineTo(x, cy);
        else {
          // gota: meia bola e uma ponta
          const r = w * 0.36;
          const by = up ? y + h - r : y + r;
          ctx.moveTo(cx - r, by);
          ctx.arc(cx, by, r, Math.PI, up ? 0 : TAU, up);
          ctx.lineTo(cx, up ? y - h * 0.05 : y + h * 1.05);
        }
        ctx.closePath();
      };
      path();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function cell(m, e) {
    const w = m.s;
    const h = m.h ?? m.s;
    const v = clamp(m.v, 0, 1);
    const i = Math.round(m.x / w);
    const j = Math.round(m.y / h);
    const b = beat == null ? 1 : 1 + 0.16 * Math.sin((beat - (i + j) / 14) * TAU);
    ctx.globalAlpha = 1;
    if (S.cells === 'full') {
      const k = e * (beat == null ? 1 : 0.9 + 0.1 * (b - 1) / 0.16);
      return paint({ ...m, k: 'rect' }, () => ctx.rect(m.x + (w * (1 - k)) / 2, m.y + (h * (1 - k)) / 2, w * k + (svg ? 0 : 0.4), h * k + (svg ? 0 : 0.4)), { x: m.x, y: m.y, w, h });
    }
    const key = shapes[(S.cells === 'tile' ? Math.floor(v * 3.99) : 0) % shapes.length];
    const k = clamp((S.cells === 'tile' ? 1 : m.whole ? 0.45 + 0.55 * v : 0.16 + 0.84 * Math.sqrt(v)) * b, 0.03, 1) * e;
    const turn = S.cells === 'tile' ? Math.floor(v * 7.99) * 90 : ((i * 7 + j * 5) % 4) * 90;
    ctx.save();
    ctx.translate(m.x + w / 2, m.y + h / 2);
    if (h !== w) ctx.scale(1, h / w);
    if (beat != null && S.cells === 'tile' && !sent(key)) ctx.rotate(ease(clamp((wave(i, j) - 0.35) / 0.3, 0, 1)) * (Math.PI / 2));
    drawVideoShape(ctx, key, CORNER[(turn / 90) % 4], 0, 0, w, k, colorOf(m.c));
    ctx.restore();
  }
  function tile(m, e) {
    const { x, y, s } = m;
    const i = Math.round(x / s);
    const j = Math.round(y / s);
    const col = colorOf(m.c);
    const ground = m.art ? m.ground : S.ground;
    ctx.save();
    if (m.part < 1) {
      ctx.beginPath();
      ctx.rect(x, y, s * m.part, s);
      ctx.clip();
    }
    ctx.globalAlpha = 1;
    if (ground) {
      const k = e;
      ctx.fillStyle = col;
      ctx.fillRect(x + (s * (1 - k)) / 2, y + (s * (1 - k)) / 2, s * k + (svg ? 0 : 0.7), s * k + (svg ? 0 : 0.7));
    }
    ctx.translate(x + s / 2, y + s / 2);
    const t = m.turn ?? (i * 7 + j * 5 + i * j) % 4;
    const key = m.only || shapes[m.shape % shapes.length];
    if (beat != null && !sent(key)) ctx.rotate(ease(clamp((wave(i, j) - 0.35) / 0.3, 0, 1)) * (Math.PI / 2));
    const other = m.art ? ink.list[((typeof m.c === 'string' ? 0 : m.c) + 1 + (m.shape % Math.max(1, n - 1))) % n] : ink.bg;
    drawVideoShape(ctx, key, CORNER[t % 4], 0, 0, s, (ground ? (m.art ? 1 : 0.8) : 0.94) * e, ground ? (other === col ? ink.bg : other) : col);
    ctx.restore();
  }
}
// ícone enviado pela pessoa não gira: um boneco deitado não é o que ela mandou
const sent = (key) => String(key).startsWith('custom:');
const snapTo = (b, s) => {
  const [x, y] = [Math.floor(b.x / s) * s, Math.floor(b.y / s) * s];
  return { x, y, w: b.x + b.w - x, h: b.y + b.h - y };
};
// a faixa inclinada cortada no quadrado da célula
function clipPoly(g, pts, s) {
  let p = pts;
  for (const [ax, lim, keep] of [[0, 0, 1], [0, s, -1], [1, 0, 1], [1, s, -1]]) {
    const out = [];
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const [ia, ib] = [(a[ax] - lim) * keep >= 0, (b[ax] - lim) * keep >= 0];
      if (ia) out.push(a);
      if (ia !== ib) {
        const t = (lim - a[ax]) / (b[ax] - a[ax]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    p = out;
    if (!p.length) return;
  }
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

/** A peça embaixo do ponteiro (a de cima ganha; ponto pequeno tem área folgada). */
export function hitTest(marks, x, y, u, V = null) {
  if (V) {
    // em 3D: a de cima na pilha, no topo dela ou na parede
    for (let i = V.order.length - 1; i >= 0; i--) {
      const m = V.order[i];
      if (!m.tip && !m.tips) continue;
      const h = V.lift(m);
      for (const k of h > 3 ? [1, 0.5, 0] : [1]) {
        const got = hitTest([m], ...V.back(x, y + h * k), u);
        if (got) return got;
      }
    }
    return null;
  }
  let near = null;
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i];
    if (!m.tip && !m.tips) continue;
    if (m.k === 'dot') {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d <= m.r) return near && near.d < d ? near.m : m;
      if (d <= (m.hit || 0) && (!near || d < near.d)) near = { m, d };
    } else if (m.k === 'rect' || m.k === 'glyph' || m.k === 'plate' || m.k === 'cell' || m.k === 'tile' || m.k === 'fig') {
      const [w, h] = m.w != null ? [m.w, m.h] : [m.s * (m.part ?? 1), m.h ?? m.s];
      const p = m.k === 'rect' && !m.block ? 4 * u : 0;
      if (x >= m.x - p && x <= m.x + w + p && y >= m.y - p && y <= m.y + h + p) return near?.m || m;
    } else if (m.k === 'arc') {
      const d = Math.hypot(x - m.x, y - m.y);
      if (d < m.r0 || d > m.r1) continue;
      const a = Math.atan2(y - m.y, x - m.x) + (m.raw ? 0 : Math.PI / 2);
      if ((((a - m.a0) % TAU) + TAU) % TAU <= m.a1 - m.a0) {
        if (!m.raw || (a - m.a0) % TAU !== undefined) return near?.m || m;
      }
    } else if (m.k === 'soft') continue;
    else if (m.k === 'line') {
      for (let j = 1; j < m.p.length; j++) if (away(x, y, m.p[j - 1], m.p[j]) < m.w / 2 + 6 * u) return near?.m || m;
    } else {
      let inside = false;
      for (const l of m.k === 'loops' ? m.p : [m.p]) for (let a = 0, b = l.length - 1; a < l.length; b = a++) if (l[a][1] > y !== l[b][1] > y && x < ((l[b][0] - l[a][0]) * (y - l[a][1])) / (l[b][1] - l[a][1]) + l[a][0]) inside = !inside;
      if (!inside) continue;
      if (near) return near.m;
      if (!m.tips) return m;
      const t = m.tips.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
      return { ...m, tip: t.slice(2) };
    }
  }
  return near?.m || null;
}
function away(x, y, a, b) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}
