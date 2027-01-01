// Segunda parte de sinal e pixel: grades em perspectiva, radar, circuito, cubos e fios.
import { shade, wait } from './layouts.js';
import { scaled, tell } from './art.js';
import { TAU, RAD, clamp, mix, luck, wave, turn, quad, sheet, list, cycle, fadeBar } from './signal.js';

/** Vista de cima e de lado: x e y no chão, z pra cima. */
const iso = (cx, cy, s, lean, spin = 45) => {
  const [c, n] = [Math.cos(spin * RAD), Math.sin(spin * RAD)];
  const k = Math.sin(lean * RAD);
  return (x, y, z = 0) => [cx + (x * c - y * n) * s, cy + (x * n + y * c) * s * k - z * s * Math.cos(lean * RAD)];
};

// ---- relevo com o número da altura em cada ponto -------------------------------------------------------
export function heights(L) {
  const S = sheet(L, { most: 24, left: false, foot: false });
  if (!S) return;
  const { D, P, k } = S;
  const N = clamp(Math.round(L.o.rills), 4, 26);
  const s = Math.min(P.w / 1.42, P.h / 0.95);
  const to = iso(P.x + P.w / 2, P.y + P.h * 0.56, s, L.o.lean || 34, 45 + (L.o.spin || 0) + (L.o.orbit ? turn(L) * 360 : 0));
  const z = (u, v) => ((D.at(clamp(u, 0, 1), clamp(v, 0, 1)) ?? 0) + 0.05 * wave(L, u + v)) * 0.5 * L.o.tall;
  const at = (i, j) => to(i / N - 0.5, j / N - 0.5, z(i / N, j / N));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const v = D.at(i / N, j / N) ?? 0;
    const c = shade(L, v);
    const w = 2.4 * L.u * L.o.weight;
    const o = (i + j) / N / 2;
    if (i < N) L.push({ k: 'line', p: [at(i, j), at(i + 1, j)], w, c, o });
    if (j < N) L.push({ k: 'line', p: [at(i, j), at(i, j + 1)], w, c, o });
  }
  const every = Math.max(1, Math.round((S.k.T * 1.5) / ((s / N) * 0.7)));
  if (L.o.values) for (let j = 0; j <= N; j += every) for (let i = (j / every) % 2 ? 0 : 0; i <= N; i += every) {
    const [x, y] = at(i, j);
    const [r, c] = D.near(Math.min(i / N, 0.999), Math.min(j / N, 0.999));
    if (D.raw[r][c] == null) continue;
    L.push({ k: 'dot', x, y, r: 2.4 * L.u, c: 'fg', solid: true, tip: tell(L, D, r, c) });
    k.text(x, y - 5 * L.u, L.fmt(D.raw[r][c]), { al: 'c', s: k.T * 0.62, w: 600, c: shade(L, D.at(i / N, j / N) ?? 0) });
  }
  scaled(L, D);
}

// ---- varredura: distância do centro é o valor ------------------------------------------------------------
export function scope(L) {
  const S = list(L, 40, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const R = Math.min(P.w, P.h) * 0.47;
  const rings = clamp(Math.round(L.o.levels), 2, 9);
  const w = 2.2 * L.u * L.o.weight;
  for (let i = 1; i <= rings; i++) {
    L.push({ k: 'arc', x: cx, y: cy, r0: (R * i) / rings - w / 2, r1: (R * i) / rings + w / 2, a0: 0, a1: TAU, c: i === rings ? 1 % L.n : 'soft', solid: true, see: i === rings ? 1 : 0.6 });
  }
  const m = clamp(Math.round(L.o.rills), 4, 72);
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU;
    const big = i % 3 === 0;
    L.push({ k: 'line', flat: true, p: [[cx + Math.cos(a) * R * (big ? 0.94 : 0.97), cy + Math.sin(a) * R * (big ? 0.94 : 0.97)], [cx + Math.cos(a) * R * 1.02, cy + Math.sin(a) * R * 1.02]], w: w * (big ? 1.6 : 1), c: 1 % L.n });
    if (big) L.push({ k: 'line', p: [[cx, cy], [cx + Math.cos(a) * R, cy + Math.sin(a) * R]], w: w * 0.7, c: 'soft', see: 0.4 });
  }
  // o feixe que gira
  const a0 = turn(L) * TAU - 0.9;
  for (let i = 0; i < 18; i++) L.push({ k: 'arc', x: cx, y: cy, r0: 0, r1: R, a0: a0 + (i / 18) * 0.7, a1: a0 + ((i + 1) / 18) * 0.7 + 0.004, c: 2 % L.n, solid: true, see: 0.02 + 0.3 * (i / 18) ** 2 * L.o.sheer });
  const spots = q.map((d, i) => { const a = i * 2.39996 + 0.4; const r = R * (0.12 + 0.82 * d); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  spots.forEach(([x, y], i) => {
    const c = i % L.n;
    const to = spots[(i + 1) % n];
    if (i % 3 !== 2 && i < n - 1) L.push({ k: 'line', p: [[x, y], to], w: w * 1.1, c: L.ramp[1 % L.n], see: 0.55, dashed: i % 2 === 1, from: 'l', o: wait(i, n) });
    const z = 11 * L.u * L.o.weight;
    if (i % 2) quad(L, [[x, y - z * 1.2], [x + z * 1.1, y + z * 0.8], [x - z * 1.1, y + z * 0.8]], c, { solid: true, o: wait(i, n), tip: S.tip(i) });
    else L.push({ k: 'rect', x: x - z * 0.8, y: y - z * 0.8, w: z * 1.6, h: z * 1.6, c, solid: true, from: 'c', o: wait(i, n), tip: S.tip(i) });
    if (L.o.axis && names[i]) {
      const left = x > cx + R * 0.5;
      k.text(x + (left ? -z * 1.6 : z * 1.6), y - z * 0.2, k.fit(names[i], P.w * 0.22, k.T * 0.72, 600), { s: k.T * 0.72, w: 600, al: left ? 'r' : 'l', c });
      k.text(x + (left ? -z * 1.6 : z * 1.6), y + k.T * 0.62, L.fmt(v[i]), { s: k.T * 0.72, w: 500, al: left ? 'r' : 'l', c });
    }
  });
}

// ---- andares: uma série por laje, uma em cima da outra ------------------------------------------------------
export function floors(L) {
  const S = sheet(L, { most: 40, left: false, foot: false });
  if (!S) return;
  const { D, P, k } = S;
  const F = Math.min(D.R, clamp(Math.round(L.o.levels), 2, 8));
  const N = clamp(Math.round(L.o.rills), 3, 20);
  const lean = L.o.lean || 28;
  const up = P.h / (F + 0.9);
  const s = Math.min(P.w / 1.44, (up * 1.75) / Math.sin(lean * RAD));
  const spin = 45 + (L.o.spin || 0);
  for (let f = 0; f < F; f++) {
    const cy = P.y + P.h - up * (f + 0.95);
    const to = iso(P.x + P.w * 0.5, cy, s, lean, spin);
    const r0 = Math.floor((f * D.R) / F);
    if (f) for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const [a, b] = [to(x, y), iso(P.x + P.w * 0.5, cy + up, s, lean, spin)(x, y)];
      L.push({ k: 'line', p: [a, b], w: 1.2 * L.u, c: 'soft', dashed: true, o: f / F });
    }
    if (L.o.ground) quad(L, [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => to(x, y)), 'bg', { solid: true, o: f / F });
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [u, y] = [(i + 0.5) / N, (j + 0.5) / N];
      const row = Math.min(D.R - 1, r0 + Math.floor(y * Math.max(1, D.R / F)));
      const v = D.R > F * 2 ? D.get(row, Math.floor(u * D.C)) : (D.at(u, (r0 + 0.5) / D.R) ?? 0) * (0.35 + 0.9 * luck(i + f * 9, j));
      if (v == null || v < 0.16) continue;
      const m = 0.42 * Math.sqrt(clamp(v, 0, 1)) * (1 + 0.1 * wave(L, u + y + f * 0.2));
      const z = 0.05 * v * L.o.tall;
      const at = (a, b, h) => to(u - 0.5 + (a * m) / N, y - 0.5 + (b * m) / N, h);
      const c = shade(L, clamp(v, 0, 0.999));
      const tip = tell(L, D, row, Math.floor(u * D.C));
      const o = (f + (i + j) / N / 2) / F;
      if (z > 0.002) {
        quad(L, [at(-1, 1, 0), at(1, 1, 0), at(1, 1, z), at(-1, 1, z)], c, { solid: true, see: 0.62, o, tip });
        quad(L, [at(1, -1, 0), at(1, 1, 0), at(1, 1, z), at(1, -1, z)], c, { solid: true, see: 0.38, o, tip });
      }
      quad(L, [at(-1, -1, z), at(1, -1, z), at(1, 1, z), at(-1, 1, z)], c, { solid: true, o, tip });
    }
    const edge = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]].map(([x, y]) => to(x, y));
    L.push({ k: 'line', p: edge, w: 1.8 * L.u, c: f % L.n, o: f / F });
    if (L.o.axis) { const pts = edge.slice(0, 4); const [x, y] = pts.reduce((a, b) => (b[0] < a[0] ? b : a)); const room = x - P.x - k.T * 0.5; const out = room > k.T * 3; k.text(out ? x - k.T * 0.5 : x, out ? y : y + k.T * 0.4, k.fit(D.rows[r0] || String(f + 1), out ? room : P.w * 0.3, k.T, 600), { w: 600, b: out ? 'm' : 't', ...(out ? { al: 'r' } : {}) }); }
  }
}

// ---- circuito espelhado: cada cabo liga os dois lados, e a grossura é o valor ----------------------------------
export function chips(L) {
  const S = list(L, 30, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const cx = P.x + P.w / 2;
  const row = P.h / (n + 1);
  const tall = P.h * 0.62;
  const chip = P.w * 0.13;
  const top = P.y + (P.h - tall) / 2;
  const pin = tall / n;
  const r = Math.min(row, P.w * 0.05);
  const bend = (pts, rad) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      const [d1, d2] = [Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, Math.hypot(c[0] - b[0], c[1] - b[1]) || 1];
      const m = Math.min(rad, d1 / 2, d2 / 2);
      const [p, z] = [[b[0] + ((a[0] - b[0]) / d1) * m, b[1] + ((a[1] - b[1]) / d1) * m], [b[0] + ((c[0] - b[0]) / d2) * m, b[1] + ((c[1] - b[1]) / d2) * m]];
      for (let t = 0; t <= 6; t++) { const e = t / 6; out.push([(1 - e) ** 2 * p[0] + 2 * e * (1 - e) * b[0] + e * e * z[0], (1 - e) ** 2 * p[1] + 2 * e * (1 - e) * b[1] + e * e * z[1]]); }
    }
    return out.push(pts.at(-1)), out;
  };
  for (const m of [-1, 1]) {
    const X = (x) => cx + m * x;
    q.forEach((v, i) => {
      const y0 = top + (i + 0.5) * pin;
      const lane = P.w * (0.2 + 0.21 * (Math.abs(i - (n - 1) / 2) / (n / 2)));
      const y1 = P.y + (i + 1) * row;
      const w = Math.max(1.6 * L.u, pin * 0.62 * v * L.o.weight);
      const c = L.o.colorBy === 'value' ? L.ramp[Math.floor(v * 0.999 * L.n)] : i % L.n;
      const p = bend([[X(chip), y0], [X(lane), y0], [X(lane), y1], [X(P.w / 2), y1]], r * L.o.bend);
      L.push({ k: 'line', flat: true, p, w, c, from: 'l', o: wait(i, n) * 0.5, tip: S.tip(i) });
      const len = p.length - 1;
      for (let j = 0; j < 2; j++) {
        const t = ((luck(i, j) + turn(L)) % 1) * len;
        const [a, b] = [p[Math.floor(t)], p[Math.min(len, Math.floor(t) + 1)]];
        L.push({ k: 'dot', x: mix(a[0], b[0], t % 1), y: mix(a[1], b[1], t % 1), r: Math.max(2.6 * L.u, w * 0.5), c: 'fg', solid: true });
      }
      L.push({ k: 'rect', x: m > 0 ? X(chip) : X(chip + pin * 0.7), y: y0 - pin * 0.24, w: pin * 0.7, h: pin * 0.48, c: 'fg', solid: true, from: 'c', o: 0.2 });
    });
    // o corpo: vidro em degradê
    fadeBar(L, m > 0 ? cx + chip * 0.06 : cx - chip, top - pin * 0.3, chip * 0.94, tall + pin * 0.6, [0, 0.2, 0.45, 0.7, 1].map((t) => cycle(L, t * 0.9 + turn(L))), false);
  }
  for (let i = 0; i < 9; i++) L.push({ k: 'rect', x: cx - chip * 0.72, y: top + ((i + 0.3) * tall) / 9, w: chip * 1.44, h: (tall / 9) * 0.34, c: 'bg', solid: true, see: 0.55, from: 'c', o: 0.4 });
  if (L.o.axis) q.forEach((_, i) => k.text(P.x + P.w, P.y + (i + 1) * row - k.small(row) * 0.4, k.fit(names[i], P.w * 0.2, k.small(row * 0.8), 600), { al: 'r', s: k.small(row * 0.8), w: 600 }));
}

// ---- degraus de cor: cada faixa anda na paleta conforme o valor ----------------------------------------------
export function shades(L) {
  const S = sheet(L, { most: 30, left: false });
  if (!S) return;
  const { D, P } = S;
  const flat = Math.round(L.o.plan) % 2 === 1;
  const N = clamp(Math.round(L.o.rills), 3, 60);
  const [far, wide] = flat ? [P.h, P.w] : [P.w, P.h];
  const sizes = Array.from({ length: N }, (_, i) => (L.o.sized ? 0.15 + (D.at((i + 0.5) / N, 0.5) ?? 0) : 1));
  const all = sizes.reduce((a, b) => a + b, 0);
  let at = 0;
  const M = 28;
  sizes.forEach((z, i) => {
    const t = (z / all) * far;
    const u = (i + 0.5) / N;
    const stops = Array.from({ length: M + 1 }, (_, j) => {
      const y = j / M;
      const v = L.o.smooth ? D.at(u, y) ?? 0 : D.at(u, 0.5) ?? 0;
      const m = L.o.mirror ? Math.abs(y - 0.5) * 2 : y;
      return cycle(L, m * 0.95 * L.o.bend + v * 0.62 + turn(L));
    });
    const near = D.near(u, 0.5);
    if (flat) fadeBar(L, P.x, P.y + at, wide, t * (1 - L.o.gap) + (L.o.gap ? 0 : 0.5 * L.u), stops, true, { from: 'l', o: wait(i, N) * 0.6, tip: tell(L, D, ...near) });
    else fadeBar(L, P.x + at, P.y, t * (1 - L.o.gap) + (L.o.gap ? 0 : 0.5 * L.u), wide, stops, false, { from: 'b', o: wait(i, N) * 0.6, tip: tell(L, D, ...near) });
    at += t;
  });
}

// ---- alvo em dither: ângulo é a coluna, anel é a linha ------------------------------------------------------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dial(L) {
  const S = sheet(L, { most: 9, left: false, foot: false });
  if (!S) return;
  const { D, P, k } = S;
  const R = Math.min(P.w, P.h) * (L.o.axis ? 0.44 : 0.485);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const N = clamp(Math.round(L.o.rills) * 4, 40, 240);
  const s = (R * 2) / N;
  const go = turn(L);
  for (let j = 0; j < N; j++) {
    let run = null;
    const flush = (i) => run && (L.push({ k: 'rect', x: cx - R + run.i * s, y: cy - R + j * s, w: (i - run.i) * s + 0.3 * L.u, h: s + 0.3 * L.u, c: run.c, solid: true, from: 'c', o: run.o, tip: run.tip }), (run = null));
    for (let i = 0; i < N; i++) {
      const [x, y] = [(i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1];
      const d = Math.hypot(x, y);
      if (d >= 1) { flush(i); continue; }
      const a = ((Math.atan2(y, x) / TAU + 1.25) % 1);
      const ring = Math.min(D.R - 1, Math.floor((1 - d) * D.R));
      const v = D.at((a + go * (ring % 2 ? 1 : -1) + 2) % 1, (ring + 0.5) / D.R, true) ?? 0;
      const q = clamp(v, 0, 0.999) * (L.n - 0.001);
      const l = Math.min(L.n - 1, Math.floor(q + (BAYER[(j % 4) * 4 + (i % 4)] + 0.5) / 16 - 0.5 + 0.0001));
      const c = L.ramp[Math.max(0, l)];
      const near = D.near(a, (ring + 0.5) / D.R);
      if (run && run.c === c && run.near[0] === near[0] && run.near[1] === near[1]) continue;
      flush(i);
      run = { i, c, near, o: d * 0.7, tip: tell(L, D, ...near) };
    }
    flush(N);
  }
  const w = 1.6 * L.u * L.o.weight;
  if (L.o.weight > 0.25) {
    for (let r = 1; r <= D.R; r++) L.push({ k: 'arc', x: cx, y: cy, r0: (R * r) / D.R - w / 2, r1: (R * r) / D.R + w / 2, a0: 0, a1: TAU, c: 'bg', solid: true });
    L.push({ k: 'arc', x: cx, y: cy, r0: R * 1.03, r1: R * 1.03 + w * 1.5, a0: 0, a1: TAU, c: L.ramp[Math.floor(L.n / 2)], solid: true });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; L.push({ k: 'line', flat: true, p: [[cx + Math.cos(a) * R * 1.03, cy + Math.sin(a) * R * 1.03], [cx + Math.cos(a) * R * 1.07, cy + Math.sin(a) * R * 1.07]], w, c: L.ramp[Math.floor(L.n / 2)] }); }
  }
  if (L.o.axis) D.cols.forEach((t, i) => { const a = ((i + 0.5) / D.C) * TAU - Math.PI / 2; if (i % Math.ceil(D.C / 14) === 0) k.text(cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R * 1.12, t, { al: Math.cos(a) > 0.2 ? 'l' : Math.cos(a) < -0.2 ? 'r' : 'c', b: 'm', w: 600 }); });
  scaled(L, D);
}

// ---- vidro cruzado: cada pedaço que nasce de um cruzamento troca de cor -----------------------------------------
const cut = (p, a, b, c) => {
  const [l, r] = [[], []];
  for (let i = 0; i < p.length; i++) {
    const [A, B] = [p[i], p[(i + 1) % p.length]];
    const [da, db] = [a * A[0] + b * A[1] - c, a * B[0] + b * B[1] - c];
    if (da <= 0) l.push(A);
    if (da >= 0) r.push(A);
    if (da * db < 0) { const t = da / (da - db); const m = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; l.push(m), r.push(m); }
  }
  return [l, r];
};
const areaOf = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
export function crossglass(L) {
  const S = list(L, 16, 'none');
  if (!S) return;
  const { P, q, n, k, names } = S;
  const tiles = clamp(Math.round(L.o.levels), 1, 16);
  const m = Math.min(tiles, n);
  const C = Math.max(1, Math.round(Math.sqrt((m * P.w) / P.h)));
  const R = Math.ceil(m / C);
  const gut = Math.min(P.w / C, P.h / R) * 0.05 * (m > 1 ? L.o.gap * 5 : 0);
  const [W, H] = [P.w / C - gut, P.h / R - gut];
  for (let i = 0; i < C * R; i++) {
    const d = i % n;
    const [x, y] = [P.x + (i % C) * (W + gut) + gut / 2, P.y + Math.floor(i / C) * (H + gut) + gut / 2];
    const G = 12;
    const snap = (v) => Math.round(v * G) / G;
    const lines = 2 + Math.round(q[d] * 5 * L.o.bend) + (L.o.mirror ? 2 : 0);
    let cells = [[[0, 0], [1, 0], [1, 1], [0, 1]]];
    const split = (a, b, c) => (cells = cells.flatMap((p) => cut(p, a, b, c).filter((z) => z.length > 2 && areaOf(z) > 1e-5)));
    for (let j = 0; j < lines; j++) {
      const w = Math.floor(luck(d, j + 1) * 5);
      const at = snap(0.17 + 0.66 * luck(d, j + 30));
      if (w === 0) split(1, 0, at);
      else if (w === 1) split(0, 1, at);
      else if (w === 2) split(1, -1, snap((at - 0.5) * 1.2));
      else if (w === 3) split(1, 1, snap(0.4 + at * 1.2));
      else split(2, luck(j, d) < 0.5 ? 1 : -1, snap(at * 2));
    }
    const rounds = Array.from({ length: L.o.mirror ? 4 + Math.round(q[d] * 2) : 1 + Math.round(q[d] * 2) + (d % 2) }, (_, j) => {
      const r = [0.42, 0.29, 0.2, 0.12][j % 4] * (1 + 0.1 * wave(L, d * 0.13 + j * 0.3)) * L.o.weight;
      if (L.o.mirror) { const b = [[1, 1, 0.92], [1, 0.45, 0.5], [0.4, 1, 0.42], [1, 1, 0.34], [0.55, 0.5, 0.2], [1, 1, 0.13]][j % 6]; return [b[0], b[1], (b[2] * r) / [0.42, 0.29, 0.2, 0.12][j % 4]]; }
      const near = luck(d, j + 60) < 0.55;
      return [near ? 0.5 : snap(0.25 + 0.5 * luck(d, j + 70)), near ? 0.5 : snap(0.25 + 0.5 * luck(d, j + 80)), r];
    });
    const layers = [cells.map((p, c) => [p, c])];
    rounds.forEach(([cx, cy, r], b) => {
      for (let l = layers.length - 1; l >= 0; l--) {
        const got = [];
        for (const [p, id] of layers[l]) {
          let z = Array.from({ length: 72 }, (_, a) => [cx + Math.cos((a / 72) * TAU) * r, cy + Math.sin((a / 72) * TAU) * r * (W / H)]);
          for (let e = 0; e < p.length && z.length > 2; e++) {
            const [A, B] = [p[e], p[(e + 1) % p.length]];
            const [a_, b_] = [B[1] - A[1], A[0] - B[0]];
            z = cut(z, a_, b_, a_ * A[0] + b_ * A[1])[0];
          }
          if (z.length > 2 && areaOf(z) > 1e-5) got.push([z, id * 7 + b * 13 + 5]);
        }
        (layers[l + 1] ||= []).push(...got);
      }
    });
    const go = Math.floor(turn(L) * L.n);
    layers.forEach((l, z) => l.forEach(([p, id]) => {
      const flips = L.o.mirror ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
      for (const [fx, fy] of flips) {
      const pts = p.map(([a, b]) => (L.o.mirror ? [x + (fx ? 1 - a / 2 : a / 2) * W, y + (fy ? 1 - b / 2 : b / 2) * H] : [x + a * W, y + b * H]));
      quad(L, pts, (Math.floor(luck(id, d + 3) * L.n * 3) + z + go) % L.n, { solid: true, o: (z + 1) / (layers.length + 1), tip: S.tip(d) });
      if (L.o.lineW !== 0) L.push({ k: 'line', sharp: true, p: [...pts, pts[0], pts[1]], w: 1.3 * L.u, c: 'bg', o: (z + 1) / (layers.length + 1) });
      }
    }));
    if (L.o.axis && gut > k.T && m <= n) k.text(x, y + H + k.T * 0.15, k.fit(names[d], W, k.T * 0.8, 600), { s: k.T * 0.8, b: 't', w: 600 });
  }
}

// ---- rastro de pixel: o tamanho do caminho é o valor ----------------------------------------------------------
export function worm(L) {
  const S = list(L, 9, 'down');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const s = Math.min(P.w, P.h) / clamp(Math.round(L.o.rills) * 2, 12, 90);
  const [C, R] = [Math.floor(P.w / s), Math.floor(P.h / s)];
  if (L.o.ground !== false) {
    for (let i = 0; i <= C; i += 4) L.push({ k: 'line', flat: true, p: [[P.x + i * s, P.y], [P.x + i * s, P.y + R * s]], w: L.u, c: 'grid' });
    for (let j = 0; j <= R; j += 4) L.push({ k: 'line', flat: true, p: [[P.x, P.y + j * s], [P.x + C * s, P.y + j * s]], w: L.u, c: 'grid' });
  }
  const seen = new Map();
  for (let i = n - 1; i >= 0; i--) {
    const long = q[i] * 5.2 * L.o.tall;
    const N = Math.round(60 + long * 190);
    const f = (t) => {
      const a = t * long * 1.5 + i * 2.1;
      return [0.5 + 0.4 * Math.sin(a * 1.13 + i) * Math.cos(a * 0.37 + i * 1.7), 0.5 + 0.42 * Math.cos(a * 0.91 + i * 0.6) * Math.cos(a * 0.21 + i)];
    };
    const show = L.t == null ? 1 : clamp(1.25 - Math.abs(L.t * 2 - 1) * 1.25, 0.05, 1);
    const wide = Math.max(2, Math.round(3.4 * L.o.weight));
    for (let t = 0; t < N * show; t++) {
      const [x, y] = f(t / N);
      const [cx, cy] = [Math.round(x * C), Math.round(y * R)];
      const head = t > N * show - 14;
      for (let b = -wide; b <= wide; b++) for (let a = -wide; a <= wide; a++) {
        const d = Math.hypot(a, b) / wide;
        if (d > 1.05 || (head && luck(a + t, b + i) > 0.55)) continue;
        const [gx, gy] = [cx + a, cy + b];
        if (gx < 0 || gy < 0 || gx >= C || gy >= R) continue;
        const band = Math.floor(d * 2.99);
        seen.set(gy * 10000 + gx, [gx, gy, (i + band + ((gx + gy) % 2 && band === 1 ? 1 : 0)) % L.n, i, t / N]);
      }
    }
  }
  const z = s * (1 - L.o.gap);
  for (const [x, y, c, i, t] of seen.values()) L.push({ k: 'rect', x: P.x + x * s, y: P.y + y * s, w: z, h: z, c, solid: true, from: 'c', o: t, tip: S.tip(i) });
  if (L.o.axis) L.legend = names.map((name, i) => ({ name, c: i % L.n }));
}

// ---- cubos: a altura da pilha é o valor -----------------------------------------------------------------------
export function cubes(L) {
  const S = sheet(L, { most: 14, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.rills), 2, 14);
  const a = Math.min(P.w / (N * 1.74), P.h / (N * 1.0 + 2.2 * L.o.tall + 0.4));
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h - a * 0.2 - N * a];
  const to = (x, y, z) => [cx + (x - y) * a * 0.866, cy + (x + y) * a * 0.5 - z * a];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = D.at((i + 0.5) / N, (j + 0.5) / N) ?? 0;
    const h = Math.max(1, Math.round((v + 0.08 * wave(L, (i + j) / N)) * 4 * L.o.tall));
    const tip = tell(L, D, ...D.near((i + 0.5) / N, (j + 0.5) / N));
    for (let z = 0; z < h; z++) {
      const c = Math.floor(luck(i * 3 + z, j * 5 + z) * 97);
      const o = (i + j) / N / 2.4 + z * 0.05;
      quad(L, [to(i, j + 1, z), to(i + 1, j + 1, z), to(i + 1, j + 1, z + 1), to(i, j + 1, z + 1)], c % L.n, { o, tip });
      quad(L, [to(i + 1, j, z), to(i + 1, j + 1, z), to(i + 1, j + 1, z + 1), to(i + 1, j, z + 1)], (c + 1) % L.n, { o, tip });
      if (z === h - 1) quad(L, [to(i, j, h), to(i + 1, j, h), to(i + 1, j + 1, h), to(i, j + 1, h)], (c + 2) % L.n, { o, tip });
    }
  }
}

// ---- medidor: quantas cápsulas acendem é o valor ------------------------------------------------------------------
export function gauge(L) {
  const S = list(L, 14);
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const row = P.h / n;
  const N = clamp(Math.round(L.o.rills), 6, 60);
  const label = L.o.axis ? Math.min(row * 0.24, k.T * 2.2) : 0;
  const w = P.w / N;
  for (let i = 0; i < n; i++) {
    const y = P.y + i * row + label * 1.25;
    const h = (row - label * 1.25) * (1 - L.o.gap);
    const on = (q[i] + 0.05 * wave(L, i * 0.2)) * N;
    for (let j = 0; j < N; j++) {
      const x = P.x + (j + 0.5) * w;
      const r = w * 0.36 * L.o.weight;
      const t = j / N;
      L.push({ k: 'line', p: [[x, y + r], [x, y + Math.max(r, h - r)]], w: r * 2, c: j < on ? cycle(L, (i * 0.13 + t * 0.7) % 1) : 'soft', see: j < on ? 1 : 0.22, from: 't', o: t * 0.7, tip: S.tip(i) });
    }
    if (label) {
      k.text(P.x, y - label * 0.25, k.fit(names[i], P.w * 0.6, label, 700), { s: label, w: 700 });
      k.text(P.x + P.w, y - label * 0.25, L.fmt(v[i]), { s: label, w: 700, al: 'r', c: 'fg' });
    }
  }
}

// ---- bolinhas soltas num círculo que gira: a quantidade é o valor --------------------------------------------------
const falls = new Map();
function fall(n, seed, spin) {
  const key = `${n} ${seed} ${spin}`;
  if (falls.has(key)) return falls.get(key);
  const r = Math.sqrt(0.5 / n);
  const p = Array.from({ length: n }, (_, i) => { const [a, d] = [luck(i, seed) * TAU, Math.sqrt(luck(i, seed + 1)) * 0.8]; return [Math.cos(a) * d, Math.sin(a) * d, 0, 0]; });
  const [F, W] = [90, spin ? 2 : 1];
  const shots = [];
  const step = (a) => {
    const [gx, gy] = [Math.sin(a) * 0.0042, Math.cos(a) * 0.0042];
    for (const b of p) (b[2] = b[2] * 0.985 + gx), (b[3] = b[3] * 0.985 + gy), (b[0] += b[2]), (b[1] += b[3]);
    for (let it = 0; it < 3; it++) {
      const g = new Map();
      const cell = r * 2;
      p.forEach((b, i) => { const id = Math.floor(b[0] / cell) * 1000 + Math.floor(b[1] / cell); g.has(id) ? g.get(id).push(i) : g.set(id, [i]); });
      p.forEach((b, i) => {
        const [cx, cy] = [Math.floor(b[0] / cell), Math.floor(b[1] / cell)];
        for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (const j of g.get((cx + x) * 1000 + cy + y) || []) if (j > i) {
          const o = p[j];
          const [dx, dy] = [o[0] - b[0], o[1] - b[1]];
          const d = Math.hypot(dx, dy) || 1e-6;
          if (d < r * 2) { const m = (r * 2 - d) / d / 2; (b[0] -= dx * m), (b[1] -= dy * m), (o[0] += dx * m), (o[1] += dy * m); const [vx, vy] = [(b[2] - o[2]) * 0.06, (b[3] - o[3]) * 0.06]; (b[2] -= vx), (b[3] -= vy), (o[2] += vx), (o[3] += vy); }
        }
        const d = Math.hypot(b[0], b[1]);
        if (d > 1 - r) { const [nx, ny] = [b[0] / d, b[1] / d]; (b[0] = nx * (1 - r)), (b[1] = ny * (1 - r)); const s = b[2] * nx + b[3] * ny; if (s > 0) (b[2] -= nx * s * 1.4), (b[3] -= ny * s * 1.4); }
      });
    }
  };
  for (let i = 0; i < 150; i++) step(0);
  if (!spin) shots.push(p.map((b) => [b[0], b[1]]));
  else for (let w = 0; w < W; w++) for (let i = 0; i < F; i++) { for (let z = 0; z < 3; z++) step(((i + z / 3) / F) * TAU); if (w === W - 1) shots.push(p.map((b) => [b[0], b[1]])); }
  if (falls.size > 6) falls.delete(falls.keys().next().value);
  return falls.set(key, { r, shots }).get(key);
}
export function jar(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, q, n, names } = S;
  const R = Math.min(P.w, P.h) * 0.485;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const all = q.reduce((a, b) => a + b, 0) || 1;
  const total = clamp(Math.round(L.o.pieces), 40, 700);
  const own = q.flatMap((v, i) => Array(Math.round((v / all) * total)).fill(i));
  const { r, shots } = fall(own.length, 7, L.t != null);
  const f = L.t == null ? 0 : (L.t % 1) * shots.length;
  const [A, B] = [shots[Math.floor(f) % shots.length], shots[(Math.floor(f) + 1) % shots.length]];
  const w = 2.4 * L.u * L.o.weight;
  L.push({ k: 'arc', x: cx, y: cy, r0: R, r1: R + w, a0: 0, a1: TAU, c: 'fg', solid: true });
  // quem é do mesmo grupo fica espalhado, como quando se mistura de verdade
  const spin = clamp(L.o.lean ?? 0, 0, 1); const ball = L.o.thick || 1; const turn = (L.t || 0) * TAU;
  own.forEach((i, j) => {
    const z = (j * 7919) % own.length;
    const t = luck(Math.floor(f), 1) < 2 ? f % 1 : 0;
    let [x, y] = [mix(A[z][0], B[z][0], t), mix(A[z][1], B[z][1], t)];
    if (spin) {
      // girando, as bolinhas grudam na parede e formam um rastro
      const a = 2.2 + turn + (luck(j, 21) + luck(j, 22) + luck(j, 23) - 1.5) * 3.1;
      const d = (1 - r * 1.1) * (1 - 0.62 * luck(j, 24) ** 2.4);
      [x, y] = [mix(x, Math.cos(a) * d, spin), mix(y, Math.sin(a) * d, spin)];
    }
    L.push({ k: 'dot', x: cx + x * R, y: cy + y * R, r: r * R * 0.94 * ball * (spin ? 0.55 + 0.75 * luck(j, 25) ** 2 : 1), c: i % L.n, o: luck(j, 2), tip: S.tip(i), solid: true });
    if (r * R > 5 * L.u && !spin) L.push({ k: 'dot', x: cx + x * R, y: cy + y * R, r: r * R * 0.4, c: i >= L.n ? 'bg' : 'fg', solid: true, o: luck(j, 2) });
  });
  if (L.o.axis) L.legend = names.slice(0, L.n * 2).map((name, i) => ({ name, c: i % L.n }));
}

// ---- feixe de ondas: a altura da onda é o valor ----------------------------------------------------------------
export function bundle(L) {
  const S = list(L, 6, 'down');
  if (!S) return;
  const { P, q, n, names } = S;
  const N = clamp(Math.round(L.o.rills), 4, 60);
  const y0 = P.y + P.h / 2;
  const w = 1.3 * L.u * L.o.weight;
  if (L.o.ground !== false) {
    for (const y of [0.04, 0.96]) L.push({ k: 'line', flat: true, p: [[P.x, P.y + P.h * y], [P.x + P.w, P.y + P.h * y]], w: 2.4 * L.u, c: 'fg' });
    for (let i = 0; i <= 40; i++) for (const y of [0.04, 0.96]) L.push({ k: 'line', flat: true, p: [[P.x + (P.w * i) / 40, P.y + P.h * y], [P.x + (P.w * i) / 40, P.y + P.h * (y < 0.5 ? y + 0.025 : y - 0.025)]], w: 1.4 * L.u, c: 'fg' });
    for (let i = 1; i < 6; i++) for (const y of [0.3, 0.7]) { const [x, z] = [P.x + (P.w * i) / 6, 9 * L.u]; L.push({ k: 'line', flat: true, p: [[x - z, P.y + P.h * y], [x + z, P.y + P.h * y]], w: 1.6 * L.u, c: 'fg' }, ); L.push({ k: 'line', flat: true, p: [[x, P.y + P.h * y - z], [x, P.y + P.h * y + z]], w: 1.6 * L.u, c: 'fg' }); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) {
    const t = j / N;
    const p = Array.from({ length: 91 }, (_, a) => {
      const x = a / 90;
      return [P.x + x * P.w, y0 + Math.sin(x * TAU * (0.75 + 0.25 * i) + i * 1.9 + t * 1.5 * L.o.bend + turn(L) * TAU) * P.h * 0.4 * (0.3 + 0.7 * q[i]) * (1 - t * 0.28)];
    });
    L.push({ k: 'line', p, w, c: cycle(L, i / n + t * 0.42), see: 0.35 + 0.65 * (1 - t), from: 'l', o: wait(i, n) * 0.5, tip: S.tip(i) });
  }
  if (L.o.axis) L.legend = names.map((name, i) => ({ name, c: i % L.n }));
}

// ---- fios no funil: a quantidade de fios é o valor ----------------------------------------------------------------
export function pinch(L) {
  const S = list(L, 30, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const all = q.reduce((a, b) => a + b, 0) || 1;
  const total = clamp(Math.round(L.o.rills) * 12, 40, 700);
  const side = L.o.axis ? Math.min(P.w * 0.22, Math.max(...names.map((t) => k.wide(t, k.T, 600))) + k.T) : 0;
  const [x0, x1] = [P.x, P.x + P.w - side];
  let at = 0;
  let j = 0;
  q.forEach((v, i) => {
    const m = Math.max(1, Math.round((v / all) * total));
    const share = v / all;
    for (let a = 0; a < m; a++, j++) {
      const s = P.y + P.h * luck(j, 5);
      const e = P.y + P.h * (at + share * ((a + 0.5) / m));
      const mid = P.y + P.h * (0.5 + (luck(j, 6) - 0.5) * 0.045 * (0.4 + L.o.hole * 4));
      const N = 26;
      const pt = (t) => {
        const c = 0.46 + 0.05 * wave(L, 0.1);
        const f = t < c ? 1 - t / c : (t - c) / (1 - c);
        const g = f ** (1.6 * L.o.bend);
        return [mix(x0, x1, t), mix(mid, t < c ? s : e, g) + 3 * L.u * wave(L, t * 2 + j * 0.05)];
      };
      for (let b = 0; b < 3; b++) L.push({ k: 'line', p: Array.from({ length: Math.ceil(N / 3) + 1 }, (_, z) => pt((b + z / Math.ceil(N / 3)) / 3)), w: 1.25 * L.u * L.o.weight, c: [cycle(L, i / n + 0.35), cycle(L, i / n + 0.16), i % L.n][b], see: 0.72, from: 'l', o: b / 3, tip: S.tip(i) });
    }
    if (side) k.text(x1 + k.T * 0.5, P.y + P.h * (at + share / 2), k.fit(names[i], side - k.T * 0.5, Math.min(k.T, P.h * share * 1.1), 600), { s: Math.min(k.T, Math.max(k.T * 0.5, P.h * share * 1.1)), b: 'm', w: 600, c: i % L.n });
    at += share;
  });
}

// ---- cratera: curvas de nível empilhadas, cada altura numa cor ----------------------------------------------------
export function crater(L) {
  const S = sheet(L, { most: 40, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const G = 46;
  const lean = L.o.lean || 38;
  const s = Math.min(P.w / 1.32, P.h / (1.32 * Math.sin(lean * RAD) + 0.4));
  const [cx, cy] = [P.x + P.w * 0.5, P.y + P.h * 0.62];
  const spin = (L.o.spin || 0) + (L.o.orbit ? turn(L) * 360 : 0);
  const to = iso(cx, cy, s, lean, spin);
  const lv = clamp(Math.round(L.o.levels), 3, 40);
  const w = 2.6 * L.u * L.o.weight;
  const V = Array.from({ length: G + 1 }, (_, j) => Array.from({ length: G + 1 }, (_, i) => {
    const [x, y] = [i / G, j / G];
    const d = Math.hypot(x - 0.5, y - 0.5) * 2;
    if (d > 1) return 0;
    const v = 0.12 + 0.84 * (D.at(x, y) ?? 0) + 0.05 * wave(L, x);
    return d > 0.94 ? Math.max(0, v * (1 - d) / 0.06) : v;
  }));
  const ringAt = (r, z, a) => to(Math.cos(a) * r, Math.sin(a) * r, z);
  for (const [r, c] of [[0.6, 0], [0.64, 0]]) L.push({ k: 'line', p: Array.from({ length: 91 }, (_, i) => ringAt(r, 0, (i / 90) * TAU)), w, c: L.ramp[c], o: 0.1 });
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; L.push({ k: 'line', flat: true, p: [ringAt(0.68, 0, a), ringAt(0.68, 0.035, a)], w: w * 1.8, c: L.ramp[0], o: 0.1 }); }
  const wall = (z) => Array.from({ length: 25 }, (_, i) => ringAt(0.53, z, (-(0.02 + (i / 24) * 0.42) - spin / 360) * TAU));
  const cold = L.ramp[Math.min(L.n - 1, Math.max(0, L.n - 2))];
  if (L.o.ground !== false) {
    for (let j = 0; j <= 8; j++) L.push({ k: 'line', p: wall(0.06 + j * 0.06), w: w * 0.9, c: cold, o: 0.3 });
    for (let i = 0; i <= 24; i++) L.push({ k: 'line', p: [wall(0.06)[i], wall(0.54)[i]], w: w * 0.9, c: cold, o: 0.3 });
  }
  for (let l = 1; l <= lv; l++) {
    const q = l / (lv + 1);
    const z = q * 0.3 * L.o.tall;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const c = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]];
      const xy = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const hit = [];
      for (let e = 0; e < 4; e++) { const [a, b] = [c[e], c[(e + 1) % 4]]; if (a > q !== b > q) { const t = (q - a) / (b - a); hit.push([mix(xy[e][0], xy[(e + 1) % 4][0], t), mix(xy[e][1], xy[(e + 1) % 4][1], t)]); } }
      for (let e = 0; e + 1 < hit.length; e += 2) L.push({ k: 'line', p: [hit[e], hit[e + 1]].map(([x, y]) => to(x / G - 0.5, y / G - 0.5, z)), w, c: shade(L, q), o: q, tip: tell(L, D, ...D.near(i / G, j / G)) });
    }
  }
  scaled(L, D);
}

// ---- colar: cada volta é uma linha, e a peça de cada conta é o valor -------------------------------------------------
export function necklace(L) {
  const S = sheet(L, { most: 9, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const out = Math.min(P.w, P.h) / 2;
  const r0 = out * L.o.hole;
  const R = Math.round(L.o.levels) || clamp(D.R, 5, 9);
  const th = (out - r0) / R;
  const at = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  for (let r = 0; r < R; r++) {
    const [a0, a1] = [r0 + r * th, r0 + (r + 1) * th * 1];
    const N = Math.max(12, Math.round(((a0 + a1) * Math.PI) / (th * 0.95) / 2) * 2);
    const go = turn(L) * (r % 2 ? -1 : 1) * 4;
    L.push({ k: 'arc', x: cx, y: cy, r0: a0, r1: a1 + 0.4 * L.u, a0: 0, a1: TAU, c: r % 3 === 2 ? 'bg' : (r * 2) % L.n, solid: true, o: r / R });
    for (let i = 0; i < N; i++) {
      const v = D.at((i + 0.5) / N, (r + 0.5) / R, true) ?? 0;
      const [b0, b1] = [((i + go) / N) * TAU, ((i + 1 + go) / N) * TAU];
      const m = (b0 + b1) / 2;
      const c = (r * 2 + 1 + Math.floor(v * 0.999 * (L.n - 1))) % L.n;
      const more = { solid: true, o: r / R, tip: tell(L, D, ...D.near((i + 0.5) / N, (r + 0.5) / R)) };
      const kind = r % 4;
      const g = mix(0.3, 0.98, v) * (L.o.weight ?? 1);
      const [lo, hi] = [mix((a0 + a1) / 2, a0, g), mix((a0 + a1) / 2, a1, g)];
      if (kind === 0) quad(L, [at(a0, b0), at(a1 - th * (1 - g) * 0.7, m), at(a0, b1)], c, more);
      else if (kind === 1) quad(L, [at(lo, m), at((a0 + a1) / 2, b1), at(hi, m), at((a0 + a1) / 2, b0)], c, more);
      else if (kind === 2) L.push({ k: 'dot', x: at((a0 + a1) / 2, m)[0], y: at((a0 + a1) / 2, m)[1], r: th * 0.46 * g, c, ...more });
      else L.push({ k: 'arc', x: cx, y: cy, r0: lo, r1: hi, a0: b0 + Math.PI / 2, a1: b0 + Math.PI / 2 + ((b1 - b0) * 0.55), c, ...more });
    }
  }
  scaled(L, D);
}

// ---- painel: cada bloco é uma linha da tabela, e a largura dos riscos vem dos valores ----------------------------------
export function panels(L) {
  const S = sheet(L, { most: 24, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const plan = Math.round(L.o.plan) % 3; // 0 blocos e leque, 1 só blocos, 2 só leque
  const fan = plan !== 1;
  const H = plan === 2 ? P.h * 0.94 : fan ? P.h * 0.6 : P.h;
  const C = clamp(Math.round(L.o.levels), 1, 12);
  const R = Math.max(1, Math.round((C * H) / P.w));
  const [w, h] = [P.w / C, H / R];
  const N = clamp(Math.round(L.o.rills), 3, 60);
  const strip = (row, i) => 0.12 + (D.at((i + 0.5) / N, ((row % D.R) + 0.5) / D.R) ?? 0) * (0.4 + 1.2 * luck(i, row)) + 0.05 * wave(L, i / N + row * 0.2);
  const ink = (row, i) => { const v = luck(i * 3 + 1, row * 7 + 2); return v < 0.18 ? 'bg' : v < 0.62 ? row % L.n : Math.floor(v * 97) % L.n; };
  const tipOf = (row, i) => tell(L, D, row % D.R, Math.min(D.C - 1, Math.floor(((i + 0.5) / N) * D.C)));
  let id = 0;
  for (let r = 0; r < (plan === 2 ? 0 : R); r++) for (let c = 0; c < C; c++, id++) {
    const z = Array.from({ length: N }, (_, i) => strip(id, i));
    const all = z.reduce((a, b) => a + b, 0);
    const lie = luck(id, 4) < 0.45;
    let at = 0;
    z.forEach((v, i) => {
      const t = v / all;
      L.push({ k: 'rect', ...(lie ? { x: P.x + c * w, y: P.y + r * h + at * h, w: w + 0.4 * L.u, h: t * h + 0.4 * L.u, from: 'l' } : { x: P.x + c * w + at * w, y: P.y + r * h, w: t * w + 0.4 * L.u, h: h + 0.4 * L.u, from: 'b' }), c: ink(id, i), solid: true, o: (id + at) / (C * R + 6), tip: tipOf(id, i) });
      at += t;
    });
  }
  if (!fan) return;
  const [cx, cy, out] = [P.x + P.w / 2, plan === 2 ? P.y + P.h : P.y + H, plan === 2 ? Math.hypot(P.w / 2, P.h) : Math.hypot(P.w / 2, P.h - H)];
  const M = Math.max(6, C * (plan === 2 ? 8 : 3));
  for (let i = 0; i < M; i++) {
    const [a0, a1] = [Math.PI / 2 + (i / M) * Math.PI, Math.PI / 2 + ((i + 1) / M) * Math.PI];
    const z = Array.from({ length: 9 }, (_, j) => strip(id + i, j * 3));
    const all = z.reduce((a, b) => a + b, 0);
    let r = 0.12;
    z.forEach((v, j) => {
      const t = (v / all) * 0.88;
      const back = plan === 2 ? Math.PI : 0;
      const cut = (x) => { const [m0, m1] = [a0 - Math.PI / 2 + back, a1 - Math.PI / 2 + back]; return [[m0, x[0]], [m1, x[0]], [m1, x[1]], [m0, x[1]]].map(([a, q]) => [clamp(cx + Math.cos(a) * out * q, P.x, P.x + P.w), clamp(cy + Math.sin(a) * out * q, P.y, P.y + P.h)]); };
      quad(L, cut([r, r + t]), ink(id + i, j), { solid: true, o: 0.6 + r * 0.4, tip: tipOf(id + i, j * 3) });
      r += t;
    });
  }
}

// ---- nuvem no cubo: cada ponto é um valor, no lugar dele em três eixos ------------------------------------------------
export function cloudbox(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const lean = L.o.lean || 24;
  const spin = (L.o.spin || 0) + 32 + (L.o.orbit ? turn(L) * 360 : 0);
  const s = Math.min(P.w / 1.44, P.h / (1.44 * Math.sin(lean * RAD) + 1.02 * Math.cos(lean * RAD)));
  const to = iso(P.x + P.w / 2, P.y + P.h / 2 + s * 0.5 * Math.cos(lean * RAD), s, lean, spin);
  const w = 2 * L.u * L.o.weight;
  const low = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  low.forEach(([x, y], i) => {
    const [a, b] = low[(i + 1) % 4];
    for (const p of [[to(x, y, 0), to(a, b, 0)], [to(x, y, 1), to(a, b, 1)], [to(x, y, 0), to(x, y, 1)]]) L.push({ k: 'line', p, w, c: 'fg', see: 0.8, o: 0.1 });
  });
  const led = Math.round(L.o.plan) % 2 === 1;
  const n = clamp(Math.round(L.o.pieces), 60, 1000);
  const r = 4.4 * L.u * L.o.weight;
  const dots = [];
  if (led) {
    const N = Math.max(4, Math.round(Math.cbrt(n)));
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let z = 0; z < N; z++) {
      const [u, y, h] = [(i + 0.5) / N, (j + 0.5) / N, (z + 0.5) / N];
      const v = (D.at(u, y) ?? 0) + 0.12 * wave(L, u + y);
      if (h < v + 0.5 / N) dots.push([u, y, h, clamp(h, 0, 0.999), 1]);
    }
  } else for (let i = 0; i < n; i++) {
    const [u, y] = [luck(i, 1), luck(i, 2)];
    const v = D.at(u, y) ?? 0;
    const g = luck(i, 3) + luck(i, 4) + luck(i, 5) - 1.5;
    dots.push([u, y, clamp(v * L.o.tall + g * 0.17 + 0.03 * wave(L, luck(i, 6)), 0, 1), v, 0.4 + 0.9 * luck(i, 7)]);
  }
  for (const [u, y, h, v, z] of dots) {
    const [x, yy] = to(u - 0.5, y - 0.5, h);
    const c = shade(L, clamp(v, 0, 0.999));
    if (L.o.glow > 0 && z > 0.9 && dots.length < 500) L.push({ k: 'soft', x, y: yy, r: r * 4, c, see: 0.3 * L.o.glow });
    L.push({ k: 'dot', x, y: yy, r: r * z, c, solid: true, o: h * 0.8, tip: tell(L, D, ...D.near(Math.min(u, 0.999), Math.min(y, 0.999))) });
  }
  scaled(L, D);
}

// ---- matriz de fios: coluna fina por valor, com os totais do lado e em cima -------------------------------------------
export function ledger(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const side = P.w * 0.13;
  const up = P.h * 0.13;
  const [x0, y0, W, H] = [P.x + side, P.y + up, P.w - side, P.h - up];
  const N = clamp(Math.round(L.o.rills) * 4, 24, 200);
  const M = clamp(Math.round(N * (H / W) * 0.5), 12, 120);
  const [w, h] = [W / N, H / M];
  const G = Math.max(2, Math.round(L.o.levels));
  const [tr, tc] = [Array(M).fill(0), Array(N).fill(0)];
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const [u, y] = [(i + 0.5) / N, (j + 0.5) / M];
    const v = D.at(u, y) ?? 0;
    const on = v * (0.35 + 0.65 * luck(i, 3)) * (0.35 + 0.65 * luck(j, 9)) * (0.6 + 0.8 * luck(i, j)) + 0.03 * wave(L, u + y);
    tr[j] += on, tc[i] += on;
    if (on < 0.1) continue;
    const g = Math.floor(u * G);
    L.push({ k: 'rect', x: x0 + i * w, y: y0 + j * h + h * 0.1, w: w * clamp(0.3 + on, 0.3, 0.92), h: h * clamp(0.4 + on * 1.2, 0.4, 1), c: (g + (on > 0.5 ? 1 : 0)) % L.n, solid: true, see: clamp(0.35 + on * 1.3, 0.3, 1), from: 't', o: (u + y) / 2, tip: tell(L, D, ...D.near(u, y)) });
  }
  const [mr, mc] = [Math.max(...tr) || 1, Math.max(...tc) || 1];
  tr.forEach((v, j) => { const z = (v / mr) * side * 0.9; L.push({ k: 'rect', x: x0 - side * 0.06 - z, y: y0 + j * h + h * 0.15, w: z, h: h * 0.7, c: j % 3 ? 1 % L.n : 2 % L.n, solid: true, from: 'r', o: 0.4 + j / M / 2 }); });
  tc.forEach((v, i) => { const z = (v / mc) * up * 0.86; L.push({ k: 'rect', x: x0 + i * w, y: y0 - up * 0.08 - z, w: w * 0.55, h: z, c: Math.floor((i / N) * G) % L.n, solid: true, from: 'b', o: 0.4 + i / N / 2 }); });
  scaled(L, D);
}
