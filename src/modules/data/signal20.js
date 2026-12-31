// Cartazes de dado, décima terceira parte: cartaz de letras. Blocos chapados, número em
// bolinha, campo de letras e barras de pixel que terminam na lista: cada barra é uma linha da tabela.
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

const spelled = (word, gap = 0.5) => { const out = []; let x = 0; for (const ch of String(word)) { if (ch === '.') { out.push([x, 4]); x += 1 + gap; continue; } const extra = { '-': '.../.../###/.../...', '%': '#.#/..#/.#./#../#.#' }[ch];
  const g = extra ? { cells: extra.split('/').flatMap((l, j) => [...l].flatMap((v, i) => (v === '#' ? [[i, j]] : []))), w: 3 } : fiveCells(ch); g.cells.forEach(([i, j]) => out.push([x + i, j])); if (g.w) x += g.w + gap; } return out; };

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
  const best = (r) => { let m = null; for (let c = 0; c < D.C; c++) { const v = D.get(r, c); if (v != null && (m == null || v > m)) m = v; } return m; };
  const floor = Math.min(0, D.lo);
  const mean = (r) => { const v = best(r); return v == null ? 0 : clamp((v - floor) / (D.hi - floor || 1), 0, 1); };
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
  rank.forEach((r, i) => { const a = (0.15 + mean(r)) / tot; box(mix(x2, x4, run), y1, mix(x2, x4, run + a), y1 + 0.006, [orange, blue, sun, hot, soft, leaf, red][i % 7], tell(L, D, r, 0)); run += a; });
  // cor que some no bloco vira clara ou escura
  const on = (c, back, far = 0.24) => (Math.abs(lum(c) - lum(back)) > far ? c : lum(back) > 0.45 ? dark : pale);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) box(x4 - 0.022 + i * 0.011, y3 - (j + 1) * 0.0105, x4 - 0.011 + i * 0.011, y3 - j * 0.0105, (i + j) % 2 ? pale : dark);

  const apart = (a, b) => Math.hypot(...[1, 3, 5].map((i) => (parseInt(a.slice(i, i + 2), 16) - parseInt(String(b).slice(i, i + 2), 16)) / 441));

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

  // onda de pixel: a linha que lidera, da primeira à última coluna
  const px = 0.0062 * s * L.o.thick;
  {
    const [bx, by, bw, bh] = [X(x0), Y(y2), (x1 - x0) * W, (y2 - y1) * H];
    const [A, B] = [Math.max(4, Math.round(bw / px)), Math.max(4, Math.round(bh / px))];
    const [ux, uy] = [bw / A, bh / B];
    const line = D.one ? rank.map((r) => mean(r)) : Array.from({ length: D.C }, (_, c) => q(at(0), c));
    const c = on(hot, orange);
    for (let i = 0; i < A; i++) {
      const f = ((i + 0.5) / A) * (line.length - 1); const a = Math.floor(f);
      const v = mix(line[a], line[Math.min(line.length - 1, a + 1)], f - a);
      const top = Math.round((0.08 + 0.5 * v) * B);
      const hit = tell(L, D, D.one ? at(Math.round(f)) : at(0), D.one ? 0 : Math.round(f));
      L.push({ k: 'rect', x: bx + i * ux, y: by - top * uy, w: ux + 0.9 * L.u, h: top * uy, c, ...solid, ...hit });
      const fade = Math.max(2, Math.round(0.07 * B));
      for (let j = top; j < Math.min(B, top + fade * 2); j++) if (j < top + fade ? (i + j) % 2 === 0 : i % 4 === (j % 2) * 2 && j % 2 === 0) L.push({ k: 'rect', x: bx + i * ux, y: by - (j + 1) * uy, w: ux, h: uy, c, ...solid, ...hit });
    }
  }

  // número em bolinha: o maior da tabela, de ponta a ponta
  let spare = 0;
  {
    const digits = (String(L.fmt(D.hi ?? 0)).replace(/[\u2212\u2013]/g, '-').replace(/,/g, '.').replace(/[^\dA-Za-z.%-]/g, '') || '0').slice(0, 7);
    const dots = spelled(digits, 1);
    const wide = Math.max(...dots.map((d) => d[0])) + 1;
    const z = Math.min(((x4 - x0) * W) / (wide * 2), ((y1 - y0) * H) / 11.4);
    const oy = Y(y1) - 10.7 * z;
    const gap = (c) => Math.min(Math.abs(lum(c) - lum(blue)), Math.abs(lum(c) - lum(bg)));
    const led = [pale, dark, ...C].sort((c, d) => gap(d) - gap(c))[0];
    spare = (x4 - x0) * W - wide * 2 * z;
    dots.forEach(([i, j]) => { for (const a of [0, 1]) for (const b of [0, 1]) { const [x, y] = [X(x0) + (i * 2 + a + 0.5) * z, oy + (j * 2 + b + 0.5) * z]; L.push({ k: 'dot', x, y, r: z * 0.44, c: led, ...solid, ...tell(L, D, at(0), 0) }); } });
  }

  // rodas: a letra preenche a volta até o valor; a primeira é a maior
  const wheels = clamp(Math.round(L.o.pieces), 0, 8);
  const up = spare > 0.17 * W && wheels > 1 ? 1 : 0;
  const small = Math.max(1, wheels - 1 - up);
  const lane = ((y3 - y2) * H) / small;
  for (let i = 0; i < wheels; i++) {
    const r = at(i); const v = 0.12 + 0.88 * mean(r);
    const lone = i === 1 && up;
    const R = lone ? Math.min(0.42 * spare, 0.4 * (y1 - y0) * H, 0.43 * (x4 - x3) * W) : i ? Math.min(0.43 * (x4 - x3) * W, lane * 0.42) : Math.min(0.43 * (x2 - x1) * W, 0.43 * (y2 - y1) * H);
    const [cx, cy] = lone ? [X((x3 + x4) / 2), Y(y1) - 0.02 * H - R] : i ? [X((x3 + x4) / 2), Y(y2) + (i - 0.5 - up) * lane] : [X((x1 + x2) / 2), Y((y1 + y2) / 2)];
    const body = on(i ? [orange, blue, hot, leaf, red, soft, blue][i - 1] : dark, lone ? bg : i ? sun : hot, 0.12);
    const ch = on(pale, body, 0.35);
    L.push({ k: 'dot', x: cx, y: cy, r: R, c: body, ...solid, ...tell(L, D, r, 0) });
    const size = Math.max(R * 0.085, 0.0062 * s) * Math.sqrt(zoom);
    const [cw, hh] = [size * 0.76, size * 0.98];
    for (let y = -R; y <= R; y += hh) for (let x = -R; x <= R; x += cw) {
      const d = Math.hypot(x, y) / R; if (d > 0.94) continue;
      const a = (Math.atan2(x, -y) / TAU + 1) % 1;
      const spoke = Math.abs(((a * 12) % 1) - 0.5) * 2;
      if (d > 0.86 || d < 0.16 || (d > 0.24 && (spoke > 0.32 || d > 0.7) && a < v)) char(cx + x, cy + y, pool[(Math.floor(a * 40) + Math.floor(d * 9) + T) % pool.length], size, ch);
    }
  }

  // barras de pixel que saem do bloco e terminam na lista: a mesma linha, o mesmo valor
  const rowsN = Math.min(n, clamp(Math.round(L.o.levels), 0, 12));
  const bars = rowsN || Math.min(n, 12);
  const [from, to] = [y2 + 0.018, y3 - 0.018];
  const step = ((to - from) * H) / bars;
  const cutS = Math.min(0.0185 * s * Math.sqrt(zoom), step * 0.4);
  const listX = X(x2) + 0.012 * W;
  const room = X(x3) - listX - 0.012 * W;
  // só entra cor que aparece no bloco e fora dele
  const seen = [...new Set([red, blue, orange, leaf, hot, soft])].map((c) => [c, Math.min(apart(c, sun), apart(c, bg))]);
  const clear = seen.filter((c) => c[1] > 0.16).map((c) => c[0]);
  const inks = clear.length > 1 ? clear : seen.sort((a, b) => b[1] - a[1]).slice(0, 3).map((c) => c[0]);
  for (let i = 0; i < bars; i++) {
    const r = at(i); const y = Y(from) + (i + 0.5) * step;
    const col = inks[i % inks.length];
    const M = Math.max(2, Math.round((step * 0.62) / px));
    const long = Math.min((x2 - x0 - 0.02) * W, (0.05 + 0.41 * mean(r)) * W * L.o.tall);
    const N = Math.max(1, Math.round(long / px));
    const hit = (c) => tell(L, D, r, clamp(c, 0, D.C - 1));
    for (let j = 0; j < M; j++) {
      const v = (j + 0.5) / M; const yy = y - (M * px) / 2 + j * px;
      let [start, was] = [0, null];
      for (let k0 = 0; k0 <= N; k0++) {
        let c = null;
        if (k0 < N) {
          const u = (k0 + 0.5) / N; const val = q(r, Math.floor(u * D.C));
          const shade = clamp((Math.abs(v - 0.36) * 1.25 + 0.34 * (1 - val)) * L.o.bend, 0, 0.94);
          const lvl = Math.floor(shade * 5 + ((k0 + j) % 2 ? 0.75 : 0.25)) / 5;
          const glow = clamp((1 - Math.abs(v - 0.3 - 0.07 * Math.sin(u * 5 + i + (L.t || 0) * TAU)) * 5.5) * (0.35 + 0.65 * val) * L.o.bend, 0, 1);
          const lit = Math.floor(glow * 4 + ((k0 + j) % 2 ? 0.75 : 0.25)) / 4;
          c = lit > 0 ? tint(col, '#ffffff', clamp(lit * 0.62, 0, 1)) : tint(col, dark, clamp(lvl * 0.9, 0, 0.9));
        }
        if (c !== was) { if (was) L.push({ k: 'rect', x: X(x0) + start * px, y: yy, w: (k0 - start) * px + 0.25 * L.u, h: px + 0.25 * L.u, c: was, ...solid, ...hit(Math.floor((start / N) * D.C)) }); [start, was] = [k0, c]; }
      }
    }
    if (i >= rowsN) continue;
    const end = X(x0) + N * px;
    for (let x = end + 0.012 * s; x < listX - 0.012 * s; x += 0.008 * s) L.push({ k: 'line', p: [[x, y], [x + 0.0045 * s, y]], w: 0.9 * L.u, c: ink, ...solid, flat: true });
    const num = [...String(L.fmt(best(r) ?? 0))].slice(0, 9);
    const full = [...String(D.rows[r] ?? '')].map((ch) => (ch === ' ' ? ch : plainLetter(ch))); const word = full.length > 18 ? [...full.slice(0, 10), '…', ...full.slice(-7)] : full;
    const set = (list, yy, c) => { const size = Math.min(cutS, room / Math.max(1, list.length) / 0.8); list.forEach((ch, j) => char(listX + (j + 0.5) * size * 0.8, yy, ch, size, c, tell(L, D, r, 0))); return size; };
    const size = Math.min(cutS, room / Math.max(1, num.length) / 0.8);
    L.push({ k: 'rect', x: listX - size * 0.18, y: y - cutS * 1.16, w: num.length * size * 0.8 + size * 0.36, h: cutS * 1.14, c: col, ...solid, ...tell(L, D, r, 0) });
    set(num, y - cutS * 0.58, on(pale, col, 0.35));
    set(word, y + cutS * 0.62, ink);
  }

  // letras grandes do nome que lidera
  if (L.o.weight > 0) { const big = 0.1 * s * L.o.weight; const spot = [[x0 + 0.02, y1 + 0.012, orange, red]]; (names[0] || []).slice(0, 1).forEach((ch, i) => char(X(spot[i][0]) + (i ? -1 : 1) * big * 0.34, Y(spot[i][1]) + big * 0.46, ch, big, on(spot[i][3], spot[i][2]), { w: 700 })); }
  const star = (u, v, r, c, full) => { const p = []; for (let i = 0; i <= 32; i++) { const a = (i / 32) * TAU; const e = Math.pow(Math.abs(Math.cos(a)), 3); const f = Math.pow(Math.abs(Math.sin(a)), 3); p.push([X(u) + Math.sign(Math.cos(a)) * e * r * 0.62 * s, Y(v) + Math.sign(Math.sin(a)) * f * r * s]); } L.push(full ? { k: 'poly', p, c, ...solid } : { k: 'line', p, w: 1 * L.u, c, ...solid }); };
  star(x1 - 0.045, y1 + 0.052, 0.03, on(ink, orange)); star(x1 + 0.04, y2 - 0.045, 0.024, on(pale, hot), true);
  if (L.o.axis) k.text(X(x0), Y(y3 + 0.022), k.fit(String(D.rows[at(0)] ?? ''), 0.4 * W, 0.0135 * s, 700), { s: 0.0135 * s, w: 700, al: 'l', b: 'm', c: ink, ...tell(L, D, at(0), 0) });
}
