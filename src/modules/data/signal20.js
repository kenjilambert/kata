// Cartazes de dado, décima terceira parte: cartaz de letras. Blocos chapados, número em
// bolinha, campo de letras e uma peça de pixel no meio; a largura dela é a linha da tabela.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck } from './signal.js';
import { full as hex, tint, lump } from './signal7.js';
import { page } from './signal8.js';
import { fiveCells, plainLetter } from '../../core/blockLetters.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const solid = { solid: true };
export const lum = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16) / 255); return 0.3 * r + 0.59 * g + 0.11 * b; };
export const ground = (L) => (typeof L.ground === 'string' ? L.ground : typeof L.bg === 'string' ? L.bg : '#101010');
const letters = (t) => [...String(t)].map(plainLetter).filter((c) => /[A-Z0-9\u3040-\u9fff]/.test(c));

const spelled = (word) => { const out = []; let x = 0; for (const ch of String(word)) { if (ch === '.') { out.push([x, 4]); x += 1.5; continue; } const g = fiveCells(ch); g.cells.forEach(([i, j]) => out.push([x + i, j])); if (g.w) x += g.w + 0.5; } return out; };

/** A tabela como a pessoa escreveu: um item por linha, mesmo quando só tem uma coluna de número. */
export function table(L, most) {
  const f = L.frame({ keep: true, sort: 'none', wide: 60 });
  const one = f.series.length < 2;
  let raw = f.names.map((_, r) => f.series.map((s) => s.vals[r] ?? null));
  let rows = f.names;
  if (raw.length > most) { const top = raw.map((v, i) => [i, Math.max(...v.map((x) => x ?? -Infinity))]).sort((a, b) => b[1] - a[1]).slice(0, most).map((x) => x[0]).sort((a, b) => a - b); raw = top.map((i) => raw[i]); rows = top.map((i) => rows[i]); }
  const all = raw.flat().filter((v) => v != null);
  const hi = all.length ? Math.max(...all) : 1;
  const lo = one ? Math.min(0, ...all) : all.length ? Math.min(...all) : 0;
  return { rows, cols: f.series.map((s) => s.name), raw, R: rows.length, C: f.series.length, hi, lo, one, get: (r, c) => raw[r]?.[c] ?? null };
}

export function letterposter(L) {
  const S = page(L, { most: 24 });
  if (!S) return;
  const { P, k } = S;
  const D = table(L, 24);
  const n = D.R;
  const [W, H] = [P.w, P.h];
  const s = Math.min(W, H);
  const X = (u) => P.x + u * W;
  const Y = (v) => P.y + v * H;
  const bg = ground(L);
  const light = lum(bg) > 0.45;
  const C = [0, 1, 2, 3, 4, 5, 6].map((i) => hex(L, i));
  const [blue, orange, hot, soft, sun, red, leaf] = C;
  const deepest = [...C, bg].sort((a, b) => lum(a) - lum(b))[0];
  const dark = lum(deepest) > 0.12 ? tint(deepest, '#000000', 0.82) : deepest;
  const pale = light ? bg : [...C].sort((a, b) => lum(b) - lum(a))[0];
  const ink = light ? dark : pale;
  const q = (r, c) => { const v = D.get(r, ((c % D.C) + D.C) % D.C); return v == null ? 0 : clamp((v - D.lo) / (D.hi - D.lo || 1), 0, 1); };
  const mean = (r) => { let [a, m] = [0, 0]; for (let c = 0; c < D.C; c++) { const v = D.get(r, c); if (v != null) (a += q(r, c)), m++; } return m ? a / m : 0; };
  const rank = Array.from({ length: n }, (_, r) => r).sort((a, b) => mean(b) - mean(a));
  const at = (i) => rank[i % n];
  const T = Math.floor((L.t || 0) * 24);
  const box = (x0, y0, x1, y1, c, more) => L.push({ k: 'rect', x: X(x0), y: Y(y0), w: (x1 - x0) * W + 0.3 * L.u, h: (y1 - y0) * H + 0.3 * L.u, c, ...solid, ...more });
  const [x0, x1, x2, x3, x4] = [0.063, 0.319, 0.58, 0.763, 0.937];
  const [y0, y1, y2, y3] = [0.073, 0.313, 0.558, 0.927];

  // blocos chapados
  box(x1, y0, x2, y1, blue);
  box(x0, y1, x1, y2, orange);
  box(x1, y1, x2, y2, hot);
  box(x2, y1, x4, y2, soft);
  box(x0, y2, x1, y3, sun);
  box(x3, y2, x4, y3, sun);
  const tot = rank.reduce((a, r) => a + 0.15 + mean(r), 0) || 1;
  let run = 0;
  rank.forEach((r, i) => { const a = (0.15 + mean(r)) / tot; const c = [orange, blue, sun, hot, soft, leaf, red][i % 7]; box(mix(x2, x4, run), y1, mix(x2, x4, run + a), y1 + 0.006, c, tell(L, D, r, 0)); box(0.078, mix(0.6, 0.764, run), 0.085, mix(0.6, 0.764, run + a), c, tell(L, D, r, 0)); run += a; });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) box(x1 - 0.022 + i * 0.011, y0 + j * 0.0105, x1 - 0.011 + i * 0.011, y0 + (j + 1) * 0.0105, (i + j) % 2 ? pale : dark);

  // letra por letra, na mesma malha
  const zoom = L.o.zoom;
  const char = (x, y, ch, size, c, more) => k.text(x, y, ch, { s: size, w: 600, al: 'c', b: 'm', c, ...more });
  const shy = Math.abs(lum(soft) - lum(pale)) > 0.1 ? tint(soft, pale, 0.86) : tint(soft, hot, 0.6);
  const names = rank.map((r) => letters(D.rows[r] ?? '') );
  const pool = names.flat().length ? names.flat() : ['0'];

  // campo de letras: onde a tabela é alta, a letra aparece
  {
    const size = 0.0104 * zoom * s;
    const [cw, chh] = [size * 0.72, size * 1.02];
    const [fx, fy] = [(x4 - x2) * W, (y2 - y1 - 0.008) * H];
    const [A, B] = [Math.min(140, Math.floor(fx / cw)), Math.min(60, Math.floor(fy / chh))];
    if (L.o.density > 0) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
      const r = at(Math.floor((j / B) * n));
      const v = q(r, Math.floor((i / A) * D.C));
      const m = 0.5 * lump(i * 0.09 + 3, j * 0.26 + 1) + 0.24 * lump(i * 0.4, j * 0.9 + 9) + 0.34 * v;
      if (m < 0.8 - 0.46 * L.o.density) continue;
      char(X(x2) + (i + 0.6) * (fx / A), Y(y1 + 0.007) + (j + 0.5) * (fy / B), pool[(i + j * 7 + T) % pool.length], size, shy, tell(L, D, r, Math.floor((i / A) * D.C)));
    }
  }

  // rodas: a letra preenche a volta até o valor
  const wheels = clamp(Math.round(L.o.pieces), 0, 8);
  const spots = [[0.853, 0.168, blue, pale], [0.85, 0.602, sun, orange], [0.85, 0.712, sun, orange], [0.85, 0.802, orange, dark], [0.676, 0.875, hot, pale], [0.7, 0.265, sun, dark], [0.8, 0.265, leaf, pale], [0.9, 0.265, red, pale]];
  for (let i = 0; i < wheels; i++) {
    const r = at(i); const v = 0.12 + 0.88 * mean(r);
    const [cx, cy, body, ch] = [X(spots[i][0]), Y(spots[i][1]), spots[i][2], spots[i][3]];
    const R = (i > 4 ? 0.034 : 0.054) * s;
    const cutY = i === 1 ? Y(y2) : -1e9;
    if (i !== 1 && body !== sun) L.push({ k: 'dot', x: cx, y: cy, r: R, c: body, ...solid, ...tell(L, D, r, 0) });
    const size = 0.0056 * s * Math.sqrt(zoom);
    const [cw, hh] = [size * 0.74, size * 0.94];
    for (let y = -R; y <= R; y += hh) for (let x = -R; x <= R; x += cw) {
      const d = Math.hypot(x, y) / R; if (d > 0.97 || cy + y - hh * 0.5 < cutY) continue;
      const a = Math.atan2(y, x) / TAU + 0.5;
      const spoke = Math.abs(((a * 10) % 1) - 0.5) * 2;
      const on = d > 0.86 || d < 0.17 || (d > 0.24 && (spoke > 0.3 || d > 0.7) && a < v) ;
      if (on) char(cx + x, cy + y, pool[(Math.floor(a * 40) + Math.floor(d * 9) + T) % pool.length], size, ch);
    }
  }

  // número em bolinha: o maior da tabela
  {
    const digits = (String(L.fmt(D.hi ?? 0)).replace(/,/g, '.').replace(/[^\d.]/g, '') || '0').slice(0, 5);
    const z = 0.0137 * s;
    const led = (word, ox, oy, clip) => spelled(word).forEach(([i, j]) => { for (const a of [0, 1]) for (const b of [0, 1]) { const [x, y] = [ox + (i * 2 + a) * z, oy + (j * 2 + b) * z]; if (y > clip - z * 0.45) continue; const inside = x > X(x1) && x < X(x2) && y > Y(y0) && y < Y(y1); L.push({ k: 'dot', x, y, r: z * 0.43, c: inside ? pale : red, ...solid, ...tell(L, D, at(0), 0) }); } });
    led(digits, X(0.379), Y(0.105), 1e9);
    led(names[0]?.[0] || '0', X(0.488), Y(0.264), Y(y1));
  }

  // lista solta: nome e valor letra por letra, com a linha que liga à peça
  const rowsN = Math.min(n, clamp(Math.round(L.o.levels), 0, 12));
  const cut = 0.0148 * s * Math.sqrt(zoom);
  for (let i = 0; i < rowsN; i++) {
    const r = at(i); const y = Y(mix(y2 + 0.02, y3 - 0.015, (i + 0.5) / rowsN));
    const lead = 0.63 + 0.05 * luck(i, 5) + 0.05 * mean(r);
    const word = [...names[i].slice(0, 9)]; const num = [...String(L.fmt(D.raw?.[r]?.[0] ?? D.get(r, 0) ?? 0))].slice(0, 7);
    const tag = i % 3 === 1; const col = [blue, orange, hot][Math.floor(i / 3) % 3];
    const wide = cut * 0.92;
    if (tag) L.push({ k: 'rect', x: X(lead) - wide * 0.6, y: y - cut * 0.62, w: wide * Math.max(1, num.length) + wide * 0.2, h: cut * 1.24, c: col, ...solid });
    if (tag) for (let x = X(0.44); x < X(lead) - wide; x += 0.008 * s) L.push({ k: 'line', p: [[x, y], [x + 0.0045 * s, y]], w: 0.9 * L.u, c: ink, ...solid, flat: true });
    num.forEach((ch, j) => char(X(lead) + j * wide, y, ch, cut, tag ? (lum(col) > 0.5 ? dark : pale) : ink, tell(L, D, r, 0)));
    word.forEach((ch, j) => { const x = X(lead) + j * wide + (j % 2 ? 0 : 0); const yy = y + cut * 1.12 + (j > 4 ? cut * 1.02 : 0); const xx = j > 4 ? x - wide * 3 : x; if (yy < Y(y3) - cut * 0.3) char(xx, yy, ch, cut, ink, tell(L, D, r, 0)); });
  }
  // coluna de letras em pé, encostada no bloco
  for (let j = 0; j < 22; j++) { const y = Y(y2) + (j + 0.7) * cut * 1.08; if (y > Y(0.86)) break; const x = X(0.8) + Math.round(2.2 * Math.sin(j * 0.62)) * cut * 0.8; char(x, y, pool[(j * 3 + T) % pool.length], cut, dark); }

  // a peça: casca de pixel com luz, miolo de letra; a largura de cada altura é o dado
  {
    const px = 0.0036 * s * L.o.thick;
    const [top, end] = [0.115, 0.922]; const tall = (end - top) * H;
    const M = Math.max(8, Math.round(tall / px)); const cx = X(x1);
    const line = D.one ? rank.map((_, i) => q(i, 0)) : Array.from({ length: D.C }, (_, c) => q(at(0), c));
    const last = line.length - 1;
    const half = (v) => { const f = v * last; const i = Math.floor(f); const t = f - i; const e = t * t * (3 - 2 * t); const a = line[Math.min(last, i)]; const b = line[Math.min(last, i + 1)]; const m = mix(a, b, e); const ends = Math.pow(clamp(Math.min(v / 0.05, (1 - v) / 0.13), 0, 1), 0.45); const wing = v < 0.13 ? 0.2 * Math.sqrt(1 - v / 0.13) : 0; const ear = Math.exp(-Math.pow((v - 0.565) / 0.018, 2)) * 0.14; return (0.56 + 0.42 * m + wing) * (0.62 + 0.38 * ends) + ear; };
    const max = 0.186 * W * L.o.tall;
    const skins = [[pale, pale], [leaf, blue], [leaf, blue], [sun, pale], [sun, pale], [orange, pale]];
    const core = (v) => (v < 0.13 ? 1 : v < 0.56 ? 0.56 - 0.06 * Math.sin(v * 9) : v < 0.68 ? 0.84 - 1.6 * Math.max(0, v - 0.6) : 0.4 - 0.5 * Math.max(0, v - 0.8));
    const tone = (side, u, v, i, j) => {
      // u: 0 no meio, 1 na beira
      const e = core(v); const wave = 0.03 * Math.sin(v * 31 + side);
      if (u < e) {
        if (v > 0.555 && v < 0.655 && u < e - 0.03) { const bow = (v - 0.555) / 0.1 + 0.42 * u * u; if (bow > 0.3 && bow < 1.06) { const st = lump(u * 5 + 3 * side, v * 90); return tint(side < 0 ? orange : tint(dark, pale, 0.6), dark, st < 0.42 ? 0.72 : st < 0.58 ? 0.38 : 0.05); } }
        return dark;
      }
      if (u > 0.965) return tint(dark, side < 0 ? leaf : blue, 0.25);
      const t = (u - e) / (1 - e); const band = clamp(Math.floor((v - 0.13) / 0.87 * skins.length + 0.35 * t), 0, skins.length - 1);
      const base = skins[band][side < 0 ? 0 : 1];
      const shine = 0.5 + 0.5 * Math.cos((t - 0.5 + wave + 0.05 * Math.sin((L.t || 0) * TAU)) * 5.4);
      const spark = Math.abs(t - 0.52 - 0.3 * Math.sin(v * 17 + side * 0.4)) < 0.1 && lump(v * 21 + side, 2.2) > 0.5;
      if (spark && L.o.bend > 0.05) return tint(base, '#ffffff', clamp(0.95 * L.o.bend, 0, 1));
      const slit = v > 0.72 && Math.abs(((v * 34 + t * 1.6) % 1) - 0.5) < 0.17 && t < 0.52; if (slit) return tint(blue, dark, 0.35);
      const step = Math.round(clamp((1 - shine) * 0.72 * L.o.bend + 0.12 * ((i + j) % 2) + 0.12 * (lump(t * 6, v * 60) - 0.5), 0, 0.9) * 6) / 6;
      return tint(base, dark, step);
    };
    for (let j = 0; j < M; j++) {
      const v = (j + 0.5) / M; const h = Math.max(1, Math.round((half(v) * max) / px)); const y = Y(top) + j * px;
      let [from, was] = [-h, null];
      for (let i = -h; i <= h; i++) { const c = i === h ? null : tone(i < 0 ? -1 : 1, Math.abs(i + 0.5) / h, v, i, j); if (c !== was) { if (was) L.push({ k: 'rect', x: cx + from * px, y, w: (i - from) * px + 0.25 * L.u, h: px + 0.25 * L.u, c: was, ...solid, ...tell(L, D, at(0), clamp(Math.floor(v * D.C), 0, D.C - 1)) }); [from, was] = [i, c]; } }
    }
    // letras do miolo: contorno claro, dentro duas cores, cheias até o valor da linha
    const size = 0.0134 * s * zoom; const [cw, hh] = [size * 0.62, size * 0.98];
    const R = Math.floor(tall / hh);
    for (let j = 1; j < R; j++) {
      const v = (j + 0.5) / R; if (v > 0.545 && v < 0.67) continue; if (v > 0.93) break;
      const w = half(v) * max * core(v) - cw * 0.9; const m = Math.floor(w / cw); const r = at(Math.floor(v * n)); const fill = mean(r); const wing = v < 0.13;
      for (let i = -m; i <= m; i++) {
        const u = Math.abs(i) / Math.max(1, m); const rim = u > 0.86 && !wing; const a = lump(i * 0.24 + 5, j * 0.42 + 2);
        if (!rim && (wing ? a < 0.6 : a > 0.46 + 0.42 * fill)) continue;
        const c = wing ? blue : rim ? (v > 0.67 ? sun : pale) : v < 0.2 ? pale : i < 0 ? (v > 0.67 ? sun : orange) : (v > 0.67 ? pale : tint(soft, hot, 0.12));
        char(cx + i * cw, Y(top) + (j + 0.5) * hh, pool[(Math.abs(i) + j * 5 + T) % pool.length], size, c, { w: 700 });
      }
    }
  }

  // letras grandes do nome que lidera e brilhos de quatro pontas
  if (L.o.weight > 0) { const spot = [[0.095, 0.27], [0.545, 0.362], [0.098, 0.516], [0.545, 0.605], [0.098, 0.884]]; (names[0] || []).slice(0, 5).forEach((ch, i) => char(X(spot[i][0]), Y(spot[i][1]), ch, 0.096 * s * L.o.weight, [red, pale, pale, red, red][i], { w: 700 })); }
  const star = (u, v, r, c, full) => { const p = []; for (let i = 0; i <= 32; i++) { const a = (i / 32) * TAU; const e = Math.pow(Math.abs(Math.cos(a)), 3); const f = Math.pow(Math.abs(Math.sin(a)), 3); p.push([X(u) + Math.sign(Math.cos(a)) * e * r * 0.62 * s, Y(v) + Math.sign(Math.sin(a)) * f * r * s]); } L.push(full ? { k: 'poly', p, c, ...solid } : { k: 'line', p, w: 1 * L.u, c, ...solid }); };
  star(0.176, 0.142, 0.036, ink); star(0.484, 0.42, 0.027, pale, true); star(0.166, 0.666, 0.023, dark);
  if (L.o.axis) [[0.063, 0.089, 'l', ink], [0.064, 0.366, 'l', lum(orange) > 0.35 ? dark : pale], [0.576, 0.475, 'r', lum(hot) > 0.35 ? dark : pale], [0.574, 0.903, 'r', ink]].forEach(([u, v, al, c], i) => i < n && k.text(X(u), Y(v), k.fit(String(D.rows[at(i)] ?? ''), 0.13 * W, 0.0135 * s, 700), { s: 0.0135 * s, w: 700, al, b: 'm', c, ...tell(L, D, at(i), 0) }));
}
