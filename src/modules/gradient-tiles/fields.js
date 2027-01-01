// Três desenhos com regra própria: listras em blocos, blocos macios e formas de
// névoa. Só conta e chamadas de Canvas 2D: roda na página, no worker e no SVG.
import { elasticCuts } from '../../core/elastic.js';
import { LIVE_KNOBS } from './living.js';

export const OWN = ['bars', 'blocks', 'mist'];
export const MIST = ['mix', 'orb', 'ring', 'arc', 'ribbon', 'drop', 'beam', 'star'];
export const BLEND = ['normal', 'light', 'ink'];
/** [chave, mín, máx, padrão, unidade, valor ao ligar]. Sem o último, não desliga. */
export const KNOBS = {
  bars: [
    ['bRows', 1, 24, 3, ''],
    ['bCols', 1, 24, 4, ''],
    ['bBars', 1, 80, 12, ''],
    ['bThick', 3, 97, 50, '%'],
    ['bFade', -100, 100, 70, '%', 70],
    ['bUneven', 0, 100, 55, '%', 55],
    ['bFlat', 0, 100, 18, '%', 25],
    ['bDots', 0, 100, 14, '%', 25],
    ['bDuo', 0, 100, 0, '%', 50],
    ['bGap', 0, 60, 0, '%', 12],
    ['bTurn', 0, 180, 0, '°'],
  ],
  blocks: [
    ['kCols', 1, 40, 6, ''],
    ['kRows', 1, 40, 10, ''],
    ['kUneven', 0, 100, 55, '%', 55],
    ['kSoftX', 0, 100, 90, '%', 90],
    ['kSoftY', 0, 100, 12, '%', 40],
    ['kVary', 0, 100, 30, '%', 30],
    ['kDark', 0, 95, 20, '%', 30],
  ],
  mist: [
    ['mMany', 1, 40, 5, ''],
    ['mSize', 5, 400, 100, '%'],
    ['mVary', 0, 100, 60, '%', 60],
    ['mSoft', 0, 100, 80, '%', 80],
    ['mThick', 4, 100, 60, '%'],
    ['mApart', 0, 200, 100, '%'],
  ],
  ...LIVE_KNOBS,
};
export const FIELD = { ...Object.fromEntries(Object.values(KNOBS).flat().map(([k, , , d]) => [k, d])), mKind: 'mix', mBlend: 'normal' };

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const luck = (i, s) => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(s + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const inksOf = (o) => {
  const list = o.colors.map((c) => c.color).filter((c) => c.toLowerCase() !== o.background.toLowerCase());
  return list.length ? list : ['#ffffff'];
};
/** Um número em movimento: na emenda do vídeo, ele caminha até o do começo. */
const mover = (time, blend) => (f) => (blend?.k != null ? lerp(f(time), f(blend.time), blend.k) : f(time));
const cutsAt = (n, uneven, seed, time, blend) => {
  if (!uneven || n < 2) return Array.from({ length: n + 1 }, (_, i) => i / n);
  const at = (t) => elasticCuts(n, t / 14, { force: (uneven / 100) * 1.3, seed, least: 0.18 });
  const a = at(time);
  return blend?.k != null ? ((b) => a.map((v, i) => lerp(v, b[i], blend.k)))(at(blend.time)) : a;
};

/** Listras: blocos lado a lado, cada um com o próprio ritmo. */
function bars(ctx, W, H, o, time, blend) {
  const at = mover(time, blend);
  const seed = o.seed % 99991;
  const inks = inksOf(o);
  const ang = (o.bTurn * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang))];
  // girado, o desenho cresce até cobrir os cantos
  const [w, h] = [W * c + H * s, W * s + H * c];
  ctx.save();
  if (o.bTurn) ctx.translate(W / 2, H / 2), ctx.rotate(ang), ctx.translate(-w / 2, -h / 2);
  const rows = cutsAt(o.bRows, o.bUneven, seed + 1, time, blend);
  const gap = (Math.min(w / o.bCols, h / o.bRows) * o.bGap) / 200;
  let above = [];
  for (let r = 0; r < o.bRows; r++) {
    const n = Math.max(1, Math.round(o.bCols * (1 + (luck(r, seed + 2) - 0.5) * (o.bUneven / 100) * 1.1)));
    const cols = cutsAt(n, o.bUneven, seed + 11 + r * 7, time, blend);
    const [y0, y1] = [rows[r] * h + gap, rows[r + 1] * h - gap];
    const mine = [];
    let left = -1;
    for (let i = 0; i < n; i++) {
      const id = r * 97 + i;
      const [x0, x1] = [cols[i] * w + gap, cols[i + 1] * w - gap];
      const bw = x1 - x0;
      if (bw <= 0 || y1 <= y0) continue;
      const top = above.find((b) => b[0] <= (x0 + x1) / 2 && b[1] >= (x0 + x1) / 2)?.[2];
      let ink = Math.floor(luck(id, seed + 3) * inks.length);
      for (let t = 0; t < inks.length && (ink === left || ink === top); t++) ink = (ink + 1) % inks.length;
      left = ink;
      mine.push([x0, x1, ink]);
      const kind = luck(id, seed + 4) * 100;
      if (inks.length > 1 && luck(id, seed + 5) * 100 < o.bDuo) {
        ctx.fillStyle = inks[(ink + 1 + Math.floor(luck(id, seed + 6) * (inks.length - 1))) % inks.length];
        ctx.fillRect(x0, y0, bw, y1 - y0);
      }
      ctx.fillStyle = inks[ink];
      if (kind < o.bFlat) {
        // o bloco cheio encosta no vizinho em pixel inteiro
        ctx.fillRect(Math.floor(x0), Math.floor(y0), Math.ceil(x1) - Math.floor(x0), Math.ceil(y1) - Math.floor(y0));
        continue;
      }
      const count = Math.max(1, Math.round(o.bBars * [0.35, 0.6, 1, 1, 1.7][Math.floor(luck(id, seed + 8) * 5)]));
      const way = luck(id, seed + 9) < 0.5 ? -1 : 1;
      const fade = (o.bFade / 100) * way;
      const pace = 0.35 * (0.5 + luck(id, seed + 10));
      const go = way * (blend?.turn ? blend.turn(pace) : time * pace);
      const beat = at((t) => Math.sin(t * 0.7 + luck(id, seed + 12) * TAU)) * 0.12;
      const fat = (q) => clamp(o.bThick / 100 + beat * Math.min(1, o.bThick / 50) + fade * (q - 0.5), 0.03, 0.98);
      ctx.beginPath();
      if (kind < o.bFlat + o.bDots) {
        const step = Math.max(Math.min(W, H) / 170, Math.min(bw, y1 - y0) / Math.max(2, Math.min(24, count)));
        const [nx, ny] = [Math.max(1, Math.round(bw / step)), Math.max(1, Math.round((y1 - y0) / step))];
        for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
          const [px, py] = [x0 + ((a + 0.5) * bw) / nx, y0 + ((b + 0.5) * (y1 - y0)) / ny];
          const rad = (Math.min(bw / nx, (y1 - y0) / ny) / 2) * Math.sqrt(fat((b + 0.5) / ny)) * 0.96;
          ctx.moveTo(px + rad, py);
          ctx.arc(px, py, rad, 0, TAU);
        }
      } else {
        const pitch = bw / count;
        const off = (((go % 1) + 1) % 1) * pitch;
        for (let a = -1; a < count; a++) {
          const mid = x0 + off + (a + 0.5) * pitch;
          const t = (pitch * fat(clamp((mid - x0) / bw, 0, 1))) / 2;
          const [l, g] = [Math.max(x0, mid - t), Math.min(x1, mid + t)];
          if (g > l) ctx.rect(l, y0, g - l, y1 - y0);
        }
      }
      ctx.fill();
    }
    above = mine;
  }
  ctx.restore();
}

/** Blocos: pixels enormes e desiguais, cada lado da borda com a própria maciez. */
function blocks(ctx, W, H, o, time, blend, { rawAt, tone, sheet, toUrl }) {
  const seed = o.seed % 99991;
  const X = cutsAt(o.kCols, o.kUneven, seed + 21, time, blend);
  const Y = cutsAt(o.kRows, o.kUneven, seed + 22, time, blend);
  const back = rgbOf(o.background);
  const cell = [];
  for (let j = 0; j < o.kRows; j++) for (let i = 0; i < o.kCols; i++) {
    const id = j * 97 + i;
    if (luck(id, seed + 23) * 100 < o.kDark) cell.push(back);
    else cell.push([...tone(rawAt((X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2) + (luck(id, seed + 24) - 0.5) * (o.kVary / 100) * 1.2)]);
  }
  const long = Math.min(o.fine || 460, Math.max(W, H));
  const k = long / Math.max(W, H);
  const [w, h] = [Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k))];
  // pra cada pixel: a casa, a vizinha e quanto dela entra
  const walk = (cuts, n, soft) => {
    const out = [];
    let i = 0;
    const m = cuts.length - 1;
    const half = (b) => (b > 0 && b < m ? Math.max(0.5 / n, (soft / 200) * Math.min(cuts[b] - cuts[b - 1], cuts[b + 1] - cuts[b])) : 0);
    for (let p = 0; p < n; p++) {
      const u = (p + 0.5) / n;
      while (i < m - 1 && u >= cuts[i + 1]) i++;
      const [a, b] = [half(i), half(i + 1)];
      if (a && u < cuts[i] + a) out.push([i, i - 1, smooth(0.5 - (u - cuts[i]) / a / 2)]);
      else if (b && u > cuts[i + 1] - b) out.push([i, i + 1, smooth(0.5 - (cuts[i + 1] - u) / b / 2)]);
      else out.push([i, i, 0]);
    }
    return out;
  };
  const [A, B] = [walk(X, w, o.kSoftX), walk(Y, h, o.kSoftY)];
  const pad = sheet(w, h);
  const px = pad.img.data;
  for (let y = 0, q = 0; y < h; y++) {
    const [j0, j1, f] = B[y];
    for (let x = 0; x < w; x++, q += 4) {
      const [i0, i1, e] = A[x];
      const [c0, c1, c2, c3] = [cell[j0 * o.kCols + i0], cell[j0 * o.kCols + i1], cell[j1 * o.kCols + i0], cell[j1 * o.kCols + i1]];
      const grit = luck(q, 3) - 0.5;
      for (let z = 0; z < 3; z++) px[q + z] = lerp(lerp(c0[z], c1[z], e), lerp(c2[z], c3[z], e), f) + grit;
      px[q + 3] = 255;
    }
  }
  pad.g.putImageData(pad.img, 0, 0);
  if (ctx.picture) return void ctx.picture(toUrl(pad.cv), 0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pad.cv, 0, 0, W, H);
}

/** Névoa: um lado da forma é cortado na faca, o outro some. */
function mist(ctx, W, H, o, time, blend) {
  const at = mover(time, blend);
  const seed = o.seed % 99991;
  const inks = inksOf(o);
  const S = Math.min(W, H);
  const lit = (o.direction * Math.PI) / 180;
  const vary = o.mVary / 100;
  const fade = o.mSoft / 100;
  const ink = (hex, a) => `rgba(${rgbOf(hex).join(', ')}, ${Math.round(clamp(a, 0, 1) * 1000) / 1000})`;
  // cada uma longe das outras: a melhor de dez tentativas
  const spots = [];
  for (let i = 0; i < o.mMany; i++) {
    let best = null;
    for (let t = 0; t < 10; t++) {
      const p = [luck(i * 31 + t, seed + 31), luck(i * 31 + t, seed + 32)];
      const far = spots.reduce((m, q) => Math.min(m, Math.hypot(q[0] - p[0], q[1] - p[1])), i ? 9 : 1 - Math.hypot(p[0] - 0.5, p[1] - 0.5));
      if (!best || far > best[2]) best = [...p, far];
    }
    spots.push(best);
  }
  // tinta em cima de fundo escuro sumia: as formas se somam entre si, numa folha
  // à parte, e a folha entra inteira por cima do fundo
  const [br, bg, bb] = rgbOf(o.background);
  const sheet = o.mBlend !== 'normal' && o.mBlend !== 'light' && !ctx.picture && br * 0.3 + bg * 0.59 + bb * 0.11 < 110 ? (globalThis.OffscreenCanvas ? new OffscreenCanvas(1, 1) : document.createElement('canvas')) : null;
  const under = ctx;
  if (sheet) {
    sheet.width = under.canvas.width;
    sheet.height = under.canvas.height;
    ctx = sheet.getContext('2d');
    ctx.setTransform(under.getTransform());
  }
  ctx.save();
  if (o.mBlend !== 'normal') ctx.globalCompositeOperation = o.mBlend === 'light' ? 'screen' : 'multiply';
  // da borda cortada (0) até onde some (1)
  const stops = (g, a, b, flip) => {
    const put = (t, c) => g.addColorStop(flip ? 1 - t : t, c);
    const end = Math.max(0.02, fade);
    put(0, ink(a, 1));
    put(end * 0.3, ink(a, 1 - fade * 0.18));
    put(end * 0.62, ink(b, 1 - fade * 0.55));
    put(end, ink(b, 1 - fade));
    if (end < 1) put(1, ink(b, 1 - fade));
    return g;
  };
  for (let i = 0; i < o.mMany; i++) {
    const kind = o.mKind === 'mix' ? MIST[1 + Math.floor(luck(i, seed + 33) * (MIST.length - 1))] : o.mKind;
    const spread = o.mApart / 100;
    const f = 0.3 + luck(i, seed + 34) * 0.4;
    const x = W / 2 + (spots[i][0] - 0.5) * W * 1.05 * spread + at((t) => Math.sin(t * f + i * 2.4)) * S * 0.05;
    const y = H / 2 + (spots[i][1] - 0.5) * H * 1.05 * spread + at((t) => Math.cos(t * f * 1.2 + i * 4.1)) * S * 0.05;
    // poucas: enormes; muitas: menores, sem sumir
    const R = S * (0.2 + 0.36 / Math.sqrt(o.mMany)) * (o.mSize / 100) * lerp(1, 0.4 + luck(i, seed + 35) * 1.5, vary);
    const turn = lit + (luck(i, seed + 36) - 0.5) * TAU * vary + at((t) => Math.sin(t * f * 0.6 + i)) * 0.35;
    const a = inks[i % inks.length];
    const b = inks[(i + 1 + Math.floor(luck(i, seed + 37) * Math.max(1, inks.length - 1))) % inks.length];
    const thick = o.mThick / 100;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.beginPath();
    if (kind === 'orb') {
      // o foco perto de um lado: ali a luz é curta, do outro ela atravessa
      ctx.arc(0, 0, R, 0, TAU);
      ctx.fillStyle = stops(ctx.createRadialGradient(-R * 0.62 * thick, 0, 0, 0, 0, R), a, b, true);
    } else if (kind === 'ring' || kind === 'arc') {
      const r = R * (1 - thick * 0.92);
      const [a0, a1] = kind === 'ring' ? [0, TAU] : [-Math.PI * 0.75, Math.PI * 0.25];
      ctx.arc(0, 0, R, a0, a1);
      if (kind === 'ring') ctx.moveTo(r, 0);
      ctx.arc(0, 0, r, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = stops(ctx.createRadialGradient(0, 0, r, 0, 0, R), a, b, luck(i, seed + 38) < 0.7);
    } else if (kind === 'drop') {
      const [t, e] = [R * 1.5, R * (0.35 + thick * 0.5)];
      ctx.moveTo(-t, 0);
      ctx.bezierCurveTo(-t * 0.3, -e * 0.2, t * 0.05, -e, t * 0.45, -e);
      ctx.arc(t * 0.45, 0, e, -Math.PI / 2, Math.PI / 2);
      ctx.bezierCurveTo(t * 0.05, e, -t * 0.3, e * 0.2, -t, 0);
      ctx.fillStyle = stops(ctx.createLinearGradient(0, -e, 0, e), a, b);
    } else if (kind === 'beam') {
      const w = R * thick * 1.1;
      ctx.moveTo(-R * 1.3, 0);
      ctx.lineTo(R * 1.7, -w);
      ctx.lineTo(R * 1.7, w);
      ctx.closePath();
      ctx.fillStyle = stops(ctx.createLinearGradient(-R * 1.3, 0, R * 1.7, 0), a, b);
    } else if (kind === 'star') {
      const n = 4 + Math.floor(luck(i, seed + 39) * 5);
      for (let q = 0; q < n; q++) {
        const [p0, p1, m] = [(q / n) * TAU, ((q + 1) / n) * TAU, ((q + 0.5) / n) * TAU];
        const dip = R * (1 - thick) * 0.9;
        if (!q) ctx.moveTo(R * 1.2, 0);
        ctx.bezierCurveTo(Math.cos(p0) * dip, Math.sin(p0) * dip, Math.cos(m) * dip, Math.sin(m) * dip, Math.cos(m) * dip, Math.sin(m) * dip);
        ctx.bezierCurveTo(Math.cos(m) * dip, Math.sin(m) * dip, Math.cos(p1) * dip, Math.sin(p1) * dip, Math.cos(p1) * R * 1.2, Math.sin(p1) * R * 1.2);
      }
      ctx.closePath();
      ctx.fillStyle = stops(ctx.createLinearGradient(-R, 0, R, 0), a, b);
    } else {
      // fita: folhas da mesma onda, cada uma mais curta; juntas, somem num lado só
      const L = R * 2.6;
      const T = R * thick * 1.2;
      const ph = at((t) => t * 0.5 + i * 1.7);
      const edge = (u, d) => [(u - 0.5) * 2 * L, Math.sin(u * TAU * 0.9 + ph) * R * 0.45 + Math.sin(u * TAU * 1.9 - ph * 0.7) * R * 0.12 + d];
      const N = fade ? 26 : 1;
      for (let q = 0; q < N; q++) {
        const d = T * (N > 1 ? lerp(1 - fade, 1, ((q + 1) / N) ** 1.4) : 1);
        ctx.beginPath();
        for (let z = 0; z <= 40; z++) (z ? ctx.lineTo : ctx.moveTo).call(ctx, ...edge(z / 40, 0));
        for (let z = 40; z >= 0; z--) ctx.lineTo(...edge(z / 40, d));
        ctx.closePath();
        ctx.fillStyle = ink(q > N * 0.55 ? b : a, N > 1 ? 0.115 : 1);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (!sheet) return;
  under.save();
  under.resetTransform();
  under.drawImage(sheet, 0, 0);
  under.restore();
}
const PAINT = { bars, blocks, mist };
export const paintField = (form, ...rest) => PAINT[form](...rest);
