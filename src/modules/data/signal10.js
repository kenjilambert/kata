// Cartazes de dado, quarta parte: pincelada sobre colagem, serra de calor, tubos,
// explosão de pixel, degraus de luz, cartões acesos, pulsos e linhas de sinal.
// Tudo sai da tabela.
import { tell } from './art.js';
import { wait } from './layouts.js';
import { TAU, clamp, mix, luck, wave, quad } from './signal.js';
import { hex, full, tint, ease, rough, scale, cutLine, whole } from './signal7.js';
import { page } from './signal8.js';

const solid = { solid: true };
const box = (P, x, y, w, h) => { const [a, b, c, d] = [clamp(x, P.x, P.x + P.w), clamp(y, P.y, P.y + P.h), clamp(x + w, P.x, P.x + P.w), clamp(y + h, P.y, P.y + P.h)]; return c > a && d > b ? { x: a, y: b, w: c - a, h: d - b } : null; };

// ---- serra de calor: cada linha da tabela é uma camada; a borda acende e o pé escurece --------------------------------------------------
export function heatridge(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const R = clamp(Math.round(L.o.levels), 1, 10);
  const N = clamp(Math.round(L.o.rills), 40, 260);
  const w = P.w / N;
  const E = 18;
  for (let e = 0; e < 26; e++) L.push({ k: 'rect', x: P.x, y: P.y + (e / 26) * P.h, w: P.w, h: P.h / 26 + L.u, c: scale(L, 0.56 - 0.44 * Math.min(1, (e / 26) * 2.1)), ...solid });
  if (L.o.glow > 0) for (let i = 0; i < 4; i++) L.push({ k: 'soft', x: P.x + P.w * 0.86, y: P.y + P.h * 0.02, r: P.h * (0.36 - 0.07 * i), c: scale(L, 0.66 + 0.1 * i), see: 0.6 * L.o.glow, ...solid });
  for (let r = 0; r < R; r++) {
    const f = R > 1 ? r / (R - 1) : 0.5;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N;
      const v = D.at(t, (r + 0.5) / R, true) ?? 0;
      const h = (0.3 * v + 0.42 * rough(t * 3.4 + r * 5, r * 2 + 1, 7) + 0.05 * (luck(i, r) - 0.5)) * L.o.tall * (1 + 0.03 * wave(L, t + r * 0.3));
      const y = Math.max(P.y, P.y + P.h * (0.5 + 0.34 * f - h * 0.62));
      const y1 = P.y + P.h;
      const long = P.h * (0.42 + 0.2 * f);
      const hot = r % 2 ? 1 : 0.74;
      const tip = tell(L, D, ...D.near(t, (r + 0.5) / R));
      for (let e = 0; e < E; e++) { const a = (e / E) ** 1.5; const b = ((e + 1) / E) ** 1.5; const yy = y + a * long; if (yy > y1) break; L.push({ k: 'rect', x: P.x + i * w, y: yy, w: w + 0.5 * L.u, h: Math.min(y1, y + b * long) - yy + 0.5 * L.u, c: scale(L, clamp(hot - a * hot * 0.95 * (1 - L.o.floor) + 0.05 * luck(i, e), 0.02, 1)), ...solid, from: 'b', o: t * 0.6, tip }); }
      if (y + long < y1) L.push({ k: 'rect', x: P.x + i * w, y: y + long, w: w + 0.5 * L.u, h: y1 - y - long, c: scale(L, Math.max(0.03, hot * 0.95 * L.o.floor)), ...solid, tip });
    }
  }
  // régua de cor no pé
  const n = L.colors?.length || 1;
  if (L.o.bend > 0) { const h = P.h * 0.05 * L.o.bend; for (let j = 0; j < 3; j++) for (let i = 0; i < 28; i++) { const v = D.at((i + 0.5) / 28, (j + 0.5) / 3) ?? 0; const wide = P.w * (0.42 + 0.16 * j); L.push({ k: 'rect', x: P.x + (i / 28) * wide, y: P.y + P.h - h * (3 - j) * 0.72, w: wide / 28 + 0.4 * L.u, h: h * 0.72, c: j === 2 ? hex(L, Math.floor((i / 28) * n)) : tint(scale(L, v), '#1fb0a0', 0.55 * luck(i >> 1, j)), ...solid, from: 'l', o: 0.6 }); } }
  if (L.o.axis) for (let r = 0; r < Math.min(3, D.R); r++) { const T = k.T * 0.85; if (D.rows[r]) k.text(P.x + P.w * (0.06 + 0.3 * r), P.y + P.h * 0.06, k.fit(D.rows[r], P.w * 0.26, T, 600), { s: T, w: 600, c: 'fg' }); }
}

// ---- tubos: cada item é uma bola que correu até o valor e deixou o rastro -----------------------------------------------------------------
export function glide(L) {
  const S = whole(L, clamp(Math.round(L.o.levels), 1, 9), 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const h = P.h / n;
  const r = Math.min(h * 0.26, P.w * 0.1) * L.o.weight;
  const N = clamp(Math.round(L.o.rills), 6, 90);
  const dark = 'fg';
  for (let i = 0; i <= n * 4; i++) { const y = P.y + (i / (n * 4)) * P.h; L.push({ k: 'line', p: [[P.x, y], [P.x + P.w, y]], w: 0.7 * L.u, c: dark, ...solid, see: 0.18 }); }
  for (let i = 0; i < n; i++) {
    const y = P.y + (i + 0.5) * h;
    const c = hex(L, i);
    const a = P.x + P.w * 0.05 + r * 1.2;
    const b = a + (P.w * 0.92 - r * 2.6) * q[i] * (1 + 0.015 * wave(L, luck(i, 2)));
    const more = { o: wait(i, n), tip: S.tip(i) };
    // ecos: a mesma pista cada vez maior
    const echo = Math.round(L.o.bend);
    for (let e = echo; e > 0; e--) { const m = r + (e / Math.max(1, echo)) * Math.min(h * 0.5 - r, r * 1.3); const s = a + (b - a) * (0.35 + 0.05 * e); const x1 = b + (m - r) * 1.4; L.push({ k: 'line', p: [...Array.from({ length: 19 }, (_, j) => { const t = Math.PI / 2 + (j / 18) * Math.PI; return [s + Math.cos(t) * m, y + Math.sin(t) * m]; }), ...Array.from({ length: 19 }, (_, j) => { const t = -Math.PI / 2 + (j / 18) * Math.PI; return [x1 + Math.cos(t) * m, y + Math.sin(t) * m]; }), [s, y + m]].map(([X, Y]) => [clamp(X, P.x, P.x + P.w), clamp(Y, P.y, P.y + P.h)]), w: 1.1 * L.u, c: dark, ...solid, see: 0.5, ...more }); }
    // rastro: a cor nasce no caminho
    for (let j = 0; j <= N; j++) { const t = j / N; const x = mix(a, b, t); L.push({ k: 'dot', x, y, r, c, ...solid, see: 0.02 + 0.13 * t ** 1.4, from: 'c', ...more }); }
    L.push({ k: 'dot', x: b, y, r, c, ...solid, see: 0.55, ...more });
    const M = Math.min(N, 44);
    for (let j = 0; j <= M; j++) { const t = (j / M) ** 0.8; L.push({ k: 'arc', x: mix(a, b, t), y, r0: r - 0.55 * L.u, r1: r + 0.55 * L.u, a0: 0, a1: Math.PI, c: dark, ...solid, see: 0.22 + 0.4 * (1 - t), ...more }); }
    L.push({ k: 'dot', x: a, y, r, c: 'bg', ...solid, ...more }); L.push({ k: 'arc', x: a, y, r0: r - 0.8 * L.u, r1: r + 0.8 * L.u, a0: 0, a1: TAU, c: dark, ...solid, ...more });
    // miolo: um ponto a cada décimo do maior
    const D = Math.round(q[i] * 10); for (let j = 0; j < D; j++) { const z = r * 0.13; L.push({ k: 'dot', x: a - r * 0.45 + (j % 5) * r * 0.225, y: y + (Math.floor(j / 5) - 0.5) * r * 0.3, r: z * 0.7, c: dark, ...solid, ...more }); }
    for (const e of [-1, 1]) for (let j = 0; j < 6; j++) L.push({ k: 'dot', x: a - r * 0.2 + (j % 3) * r * 0.24, y: y + e * r * 1.42 + (j > 2 ? 1 : -1) * r * 0.1, r: r * 0.085, c: dark, ...solid, ...more });
    if (L.o.axis) { const T = Math.min(k.T, h * 0.12); k.text(P.x + P.w * 0.05, y - h * 0.4, k.fit(names[i], P.w * 0.4, T, 600), { s: T, w: 600, c: 'fg' }); k.text(b, y + T * 0.35, L.fmt(v[i]), { s: T, w: 700, al: 'c', c: 'fg' }); }
  }
}

// ---- explosão de pixel: um braço de blocos por item e os fios que seguem até a borda ------------------------------------------------------
export function pixelburst(L) {
  const S = whole(L, 24, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [cx, cy] = [P.x + P.w * 0.5, P.y + P.h * 0.5];
  const G = clamp(Math.round(L.o.rills), 14, 90);
  const s = Math.max(P.w, P.h) / G;
  const far = Math.min(P.w, P.h) * 0.62;
  const cells = new Map();
  const add = (i, j, d, who) => { const key = i + ',' + j; const was = cells.get(key); cells.set(key, { z: (was?.z || 0) + d, who }); };
  q.forEach((d, i) => {
    const a = (i / n) * TAU + 0.5 + 0.02 * wave(L, i / n);
    const long = far * (0.25 + 0.85 * d) * L.o.tall;
    const M = Math.round(long / s);
    for (let e = 0; e < M; e++) { const t = e / Math.max(1, M); const wide = L.o.weight * (1.7 * (1 - t) + 0.35 + 0.8 * luck(e, i)); const [x, y] = [Math.cos(a) * e, Math.sin(a) * e]; for (let g = -Math.ceil(wide); g <= Math.ceil(wide); g++) if (Math.abs(g) <= wide) add(Math.round(x - Math.sin(a) * g), Math.round(y + Math.cos(a) * g), 0.32 + 0.5 * (1 - t) * luck(e + g, i + 3), i); }
    // os fios
    const F = Math.round(L.o.bend * (2 + 5 * d));
    for (let g = 0; g < F; g++) { const b = a + (g / Math.max(1, F - 1) - 0.5) * 0.42; const open = luck(g, i + 7) < 0.45; const end = open ? Math.max(P.w, P.h) : far * (0.55 + 0.6 * luck(g, i + 9)); const c = cutLine(P, [cx + Math.cos(b) * s * 2, cy + Math.sin(b) * s * 2], [cx + Math.cos(b) * end, cy + Math.sin(b) * end]); if (!c) continue; L.push({ k: 'line', p: c, w: 1.1 * L.u, c: hex(L, 1), ...solid, see: 0.75, from: 'l', o: 0.3, tip: S.tip(i) }); if (!open) L.push({ k: 'dot', x: c[1][0], y: c[1][1], r: 2.6 * L.u, c: hex(L, 0), ...solid, o: 0.7, tip: S.tip(i) }); }
  });
  for (const [key, { z, who }] of [...cells].sort((a, b) => a[1].z - b[1].z)) { const [i, j] = key.split(',').map(Number); const b = box(P, cx + (i - 0.5) * s, cy + (j - 0.5) * s, s + 0.4 * L.u, s + 0.4 * L.u); if (b) L.push({ k: 'rect', ...b, c: scale(L, clamp(1 - z * 0.42, 0, 1)), ...solid, see: clamp(0.35 + z * 0.4, 0, 1), from: 'c', o: Math.hypot(i, j) / G, tip: S.tip(who) }); }
  if (L.o.axis) q.forEach((d, i) => { const a = (i / n) * TAU + 0.5; const T = k.T * 0.72; const R = far * (0.32 + 0.85 * d) * L.o.tall; k.text(clamp(cx + Math.cos(a) * R, P.x + T * 3, P.x + P.w - T * 3), clamp(cy + Math.sin(a) * R, P.y + T * 1.4, P.y + P.h - T), k.fit(`${names[i]} ${L.fmt(v[i])}`, P.w * 0.2, T, 600), { s: T, w: 600, al: 'c', c: 'fg' }); });
}

// ---- degraus de luz: cada linha é uma barra canelada que começa onde o valor manda --------------------------------------------------------
export function lightsteps(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const B = clamp(Math.round(L.o.levels), 1, 8);
  const R = clamp(Math.round(L.o.pieces), 2, 40);
  const N = clamp(Math.round(L.o.rills), 6, 90);
  L.push({ k: 'rect', x: P.x, y: P.y, w: P.w, h: P.h, c: scale(L, 0), ...solid });
  // colunas lisas entre os blocos
  const wide = Array.from({ length: B }, (_, b) => 0.7 + 0.8 * luck(b, 3)); const sum = wide.reduce((a, b) => a + b, 0) + B * 0.62; let x = P.x;
  for (let b = 0; b < B; b++) {
    const bar = (0.62 / sum) * P.w;
    for (const [e, f] of [[0, 0.5], [0.5, 0.5]]) L.push({ k: 'rect', x: x + e * bar, y: P.y, w: f * bar + 0.5 * L.u, h: P.h, c: scale(L, (e ? 0.36 : 0.07) + 0.1 * luck(b, 6)), ...solid });
    if (L.o.axis) { const T = Math.min(k.T * 0.8, bar * 0.3); const t = String(D.cols[D.near((b + 0.5) / B, 0.2)[1]] || ''); if (t) k.text(x + bar * 0.62, P.y + P.h - T * 0.8, k.fit(t, P.h * 0.5, T, 500), { s: T, w: 500, c: 'fg', rot: -90 }); }
    x += bar;
    const w = (wide[b] / sum) * P.w;
    for (let r = 0; r < R; r++) {
      const v = clamp((D.at((b + 0.5) / B, (r + 0.5) / R) ?? 0) + 0.02 * wave(L, r / R), 0, 1);
      const y = P.y + (r / R) * P.h; const h = P.h / R;
      const start = clamp((0.1 + 0.55 * (r / R)) * L.o.bend + 0.12 * (Math.floor((r * 3) / R) % 2), 0, 0.82);
      const end = clamp(start + 0.18 + 0.75 * v, 0, 1);
      const tip = tell(L, D, ...D.near((b + 0.5) / B, (r + 0.5) / R));
      for (let i = 0; i < N; i++) { const t = (i + 0.5) / N; const lit = t > start && t < end; const f = (t - start) / (end - start); const c = lit ? scale(L, clamp(0.6 + 0.4 * f - 0.05 * (i % 3), 0, 1)) : t <= start ? scale(L, 0.12 + 0.32 * (t / Math.max(0.01, start)) * luck(i, b)) : scale(L, 0.03 + 0.22 * (luck(i, b + 5) < 0.3 ? 1 : 0)); L.push({ k: 'rect', x: x + (i / N) * w, y, w: w / N + 0.4 * L.u, h: h + 0.4 * L.u, c, ...solid, from: 'l', o: (r / R) * 0.6, tip }); if (lit) L.push({ k: 'rect', x: x + (i / N) * w, y, w: 0.7 * L.u, h, c: scale(L, 0.45), ...solid, see: 0.5, tip }); }
      L.push({ k: 'rect', x, y, w, h: 1.1 * L.u, c: scale(L, 0.5), ...solid, see: 0.55 });
    }
    x += w;
  }
}

// ---- linhas de sinal: risco, xis, ponto e hachura em trechos do tamanho do valor ----------------------------------------------------------
export function signrows(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const R = clamp(Math.round(L.o.levels), 4, 60);
  const h = P.h / R;
  const N = clamp(Math.round(L.o.rills), 10, 120);
  const s = P.w / N;
  const n = L.colors?.length || 1;
  const w = Math.min(s, h) * 0.17 * L.o.weight;
  for (let r = 0; r < R; r++) {
    let i = -Math.floor(4 * luck(r, 1)); let g = 0;
    const y = P.y + r * h; const mid = y + h / 2;
    while (i < N) {
      const u = clamp((i + 1) / N, 0, 0.999);
      const v = clamp(D.at(u, (r + 0.5) / R) ?? 0, 0, 1);
      const run = 3 + Math.floor((2 + 13 * v) * (0.5 + luck(r * 7 + g, 3)));
      const kind = luck(r * 5 + g, 9);
      const c = L.colors ? L.colors[Math.floor(luck(r * 3 + g, 11) * n)] : 0;
      const c2 = L.colors ? L.colors[Math.floor(luck(r + g * 5, 13) * n)] : 0;
      const more = { ...solid, o: 0.6 * u, tip: tell(L, D, ...D.near(u, (r + 0.5) / R)) };
      const [a, b] = [Math.max(0, i), Math.min(N, i + run)];
      const X = (z) => P.x + z * s;
      const slash = (step, m = 1, col = c, flip = 1) => { for (let z = a; z < b; z += step) { const seg = cutLine(P, [X(z + 0.1), mid + flip * h * 0.36], [X(z + 0.1) + Math.min(s, h) * 0.72, mid - flip * h * 0.36]); if (seg) L.push({ k: 'line', flat: true, p: seg, w: w * m, c: col, ...more }); } };
      const dots = (step, z0, col = c) => { for (let z = a; z < b; z += step) for (const e of [-1, 1]) L.push({ k: 'dot', x: X(z + step / 2), y: mid + e * h * 0.2, r: Math.min(s, h) * z0, c: col, ...more }); };
      if (b > a) {
        if (kind < 0.24) slash(1);
        else if (kind < 0.34) slash(2);
        else if (kind < 0.44) { slash(1, 0.9); slash(1, 0.9, c, -1); }
        else if (kind < 0.56) dots(1, 0.12);
        else if (kind < 0.88) { const y0 = mid - h * 0.42; const hh = h * 0.84; L.push({ k: 'line', p: [[X(a) + hh / 2, mid], [Math.max(X(a) + hh / 2 + 1, X(b) - hh / 2), mid]], w: hh, c, from: 'l', ...more }); if (kind < 0.66) slash(0.6, 0.62, L.ground); else if (kind < 0.76) { for (let z = a; z < b; z += 0.5) for (let e = 0; e < 3; e++) L.push({ k: 'dot', x: X(z + 0.25 + (e % 2) * 0.25), y: y0 + ((e + 0.5) / 3) * hh, r: Math.min(s, h) * 0.075, c: L.ground, ...more }); } else if (kind < 0.8) slash(0.5, 0.5, c2); }
      }
      i += run + (luck(r + g, 21) < 0.35 * L.o.bend ? 1 + Math.floor(5 * luck(g, r)) : 0);
      g += 1;
      if (g > 80) break;
    }
  }
  if (L.o.axis) for (let r = 0; r < R; r += Math.ceil(R / 8)) { const T = Math.min(k.T * 0.8, h * 0.9); const t = String(D.rows[D.near(0, (r + 0.5) / R)[0]] || ''); if (t) k.text(P.x + T * 0.5, P.y + (r + 0.5) * h + T * 0.35, k.fit(t, P.w * 0.2, T, 700), { s: T, w: 700, c: 'fg', plate: true }); }
}
