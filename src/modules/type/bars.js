// Barras: cada letra vira fileiras de barras em pé. Onde a fileira pesa elas se
// encostam e viram bloco, nas pontas afinam até sumir.
import { sized } from './textSize.js';
import { rng } from './glyph.js';

export const BARS_ZERO = { gRows: 8, gPitch: 34, gFat: 100, gThin: 12, gRun: 45, gTone: 45, gSplit: 0, gLoose: 40, gStretch: 120, gRib: 0, gBack: 0, gMiss: 0 };
export const BARS_RANGES = { gRows: [2, 40], gPitch: [6, 160], gFat: [20, 100], gThin: [2, 100], gRun: [0, 100], gTone: [0, 100], gSplit: [0, 90], gLoose: [0, 100], gStretch: [40, 300], gRib: [0, 100], gBack: [0, 100], gMiss: [0, 100] };

const N = 128;
const seen = new Map();
/** Quanto da letra existe em cada fatia: N por N, já cortado nas bordas da tinta. */
function inkOf(ch, font) {
  const key = ch + font;
  if (seen.has(key)) return seen.get(key);
  const S = 320;
  const cv = Object.assign(document.createElement('canvas'), { width: S * 1.5, height: S * 1.5 });
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.font = `900 ${S}px ${font.includes(',') ? font : `"${font}", sans-serif`}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, S * 0.75, S * 0.78);
  const M = cv.width;
  const d = g.getImageData(0, 0, M, M).data;
  let [x0, y0, x1, y1] = [M, M, 0, 0];
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (d[(y * M + x) * 4 + 3] > 90) (x < x0 && (x0 = x), x > x1 && (x1 = x), y < y0 && (y0 = y), y > y1 && (y1 = y));
  const out = x1 <= x0 ? null : { w: x1 - x0 + 1, h: y1 - y0 + 1, top: y0, on: (u, v) => { const [x, y] = [x0 + Math.floor(u * (x1 - x0)), y0 + Math.floor(v * (y1 - y0))]; return u >= 0 && u <= 1 && v >= 0 && v <= 1 && d[(y * M + x) * 4 + 3] > 110; } };
  if (seen.size > 160) seen.clear();
  seen.set(key, out);
  return out;
}

export function paintBars(g, W, H, o, t, P) {
  const lines = String(o.text || '').split('\n').map((l) => [...l.trim()]).filter((l) => l.length).slice(0, 8).map((l) => l.slice(0, 24));
  if (!lines.length) lines.push(['K']);
  // letra na mesma altura: as fileiras casam de uma pra outra
  const rows = lines.map((l) => {
    const list = l.map((ch) => (ch === ' ' ? { w: 0.35 } : ((k) => (k ? { k, w: (Math.min(1.5, Math.max(0.16, k.w / k.h)) * o.gStretch) / 100, low: k.h < 170 && !/\p{L}|\p{N}/u.test(ch) } : { w: 0.35 }))(inkOf(ch, o.font))));
    return { list, w: list.reduce((a, b) => a + b.w, 0) + 0.12 * (list.length - 1) };
  });
  const gap = 0.14;
  const wide = Math.max(...rows.map((r) => r.w));
  const tall = rows.length + gap * (rows.length - 1);
  const s = sized(o, Math.min((W * 0.8) / wide, (H * 0.8) / tall), Math.min(W, H), 1.4);
  const cs = o.palette.colors;
  const n = Math.round(o.gRows);
  const step = s / o.gPitch;
  const rh = s / n;
  const moving = o.motion && o.motion !== 'none';
  let y = (H - tall * s) / 2;
  if (o.gBack > 0) dashes(g, W, H, { o, cs, s, step, y0: y - s * gap * 0.5, pitch: s * (1 + gap), t, P, moving });
  rows.forEach((r, li) => {
    let x = o.align === 'left' ? (W - wide * s) / 2 : o.align === 'right' ? (W + wide * s) / 2 - r.w * s : (W - r.w * s) / 2;
    r.list.forEach((c, ci) => {
      const w = c.w * s;
      if (c.k) {
        const hBox = c.low ? Math.max(rh, (c.k.h / 235) * s) : s;
        for (let j = 0; j < n; j++) {
          const v = ((j + 0.5) * rh - (s - hBox) * (c.low && c.k.top < 200 ? 0 : 1)) / hBox;
          if (v < 0 || v > 1) continue;
          const R = rng(o.seed * 97 + li * 7919 + ci * 313 + j * 17);
          // os trechos da fileira que têm tinta
          const spans = [];
          let from = -1;
          const Q = Math.max(8, Math.round((w / step) * 2));
          for (let q = 0; q <= Q; q++) {
            const u = (q + 0.5) / Q;
            const on = q < Q && [-0.3, 0, 0.3].filter((e) => c.k.on(u, Math.min(0.99, Math.max(0.01, v + e / n)))).length > 1;
            if (on && from < 0) from = u - 0.5 / Q;
            if (!on && from >= 0) (spans.push([from, u - 0.5 / Q]), (from = -1));
          }
          if (o.gRib > 0) { ribs(g, spans, { x, y: y + j * rh, w, rh, j, n, o, cs, s, key: o.seed * 97 + li * 7919 + ci * 313, far: li + ci / Math.max(1, r.list.length) }); continue; }
          for (const [a, b] of spans) {
            const out = (o.gLoose / 100) * 4 * step * R();
            const [xa, xb] = [x + a * w - (R() < 0.5 ? out : 0), x + b * w + (R() < 0.5 ? out : 0)];
            const m = Math.max(1, Math.round((xb - xa) / step));
            // onde a fileira pesa, e até onde o peso chega
            const at = (R() < 0.5 ? R() * 0.3 : 1 - R() * 0.3) + (moving ? 0.3 * Math.sin(((t * (o.speed || 1)) / P + R()) * Math.PI * 2) : 0);
            const reach = 0.3 + R() * 0.75;
            let col = 0;
            let left = 0;
            for (let i = 0; i < m; i++) {
              const u = (i + 0.5) / m;
              const far = Math.min(1, Math.abs(u - at) / reach);
              const heavy = Math.max(0, 1 - far) ** 0.8;
              const f = (o.gThin + (o.gFat - o.gThin) * Math.min(1, heavy * 1.5) * (0.82 + 0.3 * R())) / 100;
              const [p, q, z] = [R(), R(), R()];
              if (left <= 0) {
                col = p < o.gTone / 100 || cs.length < 2 ? 0 : 1 + Math.floor(q * (cs.length - 1));
                left = 1 + Math.floor(z * (o.gRun / 100) * 6 * heavy);
              }
              left -= 1;
              const bw = Math.min(1, Math.max(0.03, f)) * step;
              g.fillStyle = cs[col % cs.length];
              // encostada na próxima, passa um fio por baixo: sem risca entre as duas
              g.fillRect(xa + i * step, y + j * rh + (rh * o.gSplit) / 200, bw >= step * 0.96 ? step * 1.02 : bw, rh * (1 - o.gSplit / 100) + (o.gSplit ? 0 : rh * 0.004));
            }
          }
        }
      }
      x += w + 0.12 * s;
    });
    y += s * (1 + gap);
  });
}

const dark = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
/** Fileira canelada: a letra vira faixas de uma cor, com risquinho em onda por cima; umas somem e deixam o tracejado. */
function ribs(g, spans, { x, y, w, rh, j, n, o, cs, key }) {
  const L = rng(key);
  const main = cs[Math.floor(L() * cs.length)];
  const next = cs[Math.floor(L() * cs.length)];
  // a faixa dura algumas fileiras: sorteio por grupo, igual em toda a letra
  let from = 0;
  let k = 0;
  while (from + 1 + Math.floor(rng(key + k * 41)() * (1 + o.gRun / 16)) <= j) (from += 1 + Math.floor(rng(key + k * 41)() * (1 + o.gRun / 16))), (k += 1);
  const R = rng(key + k * 131 + 7);
  const pick = R();
  const color = pick < 0.34 + o.gTone / 220 ? main : pick < 0.7 + o.gTone / 400 ? next : cs[Math.floor(R() * cs.length)];
  const gone = R() < (o.gMiss / 100) * 0.62;
  const flat = R() < 0.22;
  const dots = R() < 0.09;
  const fine = Math.max(1.6, (rh * 9) / o.gPitch) * 1.15;
  for (const [a, b] of spans) {
    const [xa, xb] = [Math.round(x + a * w), Math.round(x + b * w)];
    if (gone) {
      g.strokeStyle = 'rgba(150,150,150,.75)';
      g.lineWidth = Math.max(1, rh * 0.03);
      g.setLineDash([rh * 0.22, rh * 0.16]);
      g.beginPath();
      for (const q of [xa, xb]) (g.moveTo(q, y), g.lineTo(q, y + rh));
      if (j === 0) (g.moveTo(xa, y), g.lineTo(xb, y));
      if (j === n - 1) (g.moveTo(xa, y + rh), g.lineTo(xb, y + rh));
      g.stroke();
      g.setLineDash([]);
      continue;
    }
    g.fillStyle = color;
    if (dots) { for (let q = xa; q < xb - fine; q += fine * 1.9) for (let e = 0; e < 3; e++) g.fillRect(q + (e % 2) * fine * 0.95, y + (e * rh) / 3, fine, rh / 5); continue; }
    g.fillRect(xa, y + rh * o.gSplit * 0.004, xb - xa, rh * (1 - o.gSplit * 0.008) + 0.6);
    if (flat) { g.fillStyle = dark(color, 0.8); g.fillRect(xa, y + rh * 0.9, xb - xa, Math.max(0.7, rh * 0.05)); continue; }
    g.strokeStyle = dark(color, 1 - (o.gRib / 100) * 0.72);
    g.lineWidth = Math.max(0.7, fine * 0.24);
    g.beginPath();
    for (let q = xa + fine * 0.8; q < xb - fine * 0.2; q += fine) { const e = (Math.round((q - xa) / fine) % 2 ? 1 : -1) * fine * 0.3; g.moveTo(q, y + rh * 0.1); g.quadraticCurveTo(q + e * 1.6, y + rh * 0.5, q, y + rh * 0.92); }
    g.moveTo(xa, y + rh * 0.97);
    g.lineTo(xb, y + rh * 0.97);
    g.stroke();
  }
}
/** Tracinhos em pé atrás das letras, em grupos, com a altura de cada linha de texto. */
function dashes(g, W, H, { o, cs, s, y0, pitch, t, P, moving }) {
  const R = rng(o.seed * 53 + 11);
  const gapX = s * 0.055;
  const unit = s * 0.042;
  const first = Math.floor(-y0 / pitch) - 1;
  for (let l = first; y0 + l * pitch < H; l++) {
    const top = y0 + l * pitch;
    let left = 0;
    let c = cs[0];
    let kind = 0;
    let [a, b] = [0, 1];
    for (let x = gapX * 0.5; x < W; x += gapX) {
      if (left <= 0) { left = 2 + Math.floor(R() * 7); c = R() < 0.24 ? '#6a6a6a' : cs[Math.floor(R() * cs.length)]; kind = R() < 0.24 ? 1 : 0; const half = R(); [a, b] = half < 0.4 ? [0, 1] : half < 0.7 ? [0, 0.48] : [0.52, 1]; if (R() > 0.35 + (o.gBack / 100) * 0.65) c = null; }
      left -= 1;
      if (!c) { R(); continue; }
      const drift = moving ? ((t * (o.speed || 1)) / P) * unit * 4 * (l % 2 ? 1 : -1) : 0;
      g.fillStyle = c;
      const fat = Math.max(1, s * 0.013);
      const [ya, yb] = [top + a * pitch + unit * 0.4, top + b * pitch - unit * 0.4];
      if (kind) g.fillRect(x, ya, fat * 1.5, yb - ya);
      else for (let y = ya + (((drift % (unit * 1.35)) + unit * 1.35) % (unit * 1.35)) - unit * 1.35; y < yb; y += unit * 1.35) { const [p, q] = [Math.max(ya, y), Math.min(yb, y + unit)]; if (q > p) g.fillRect(x, p, fat, q - p); }
      R();
    }
  }
}
