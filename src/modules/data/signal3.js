// Painel e volume: relevo, espaço aéreo, placa, caixas de luz, torre, colunas
// acesas, gel, fitas, mola, clarões e arcos. Cada peça lê o valor de um jeito.
import { shade, wait } from './layouts.js';
import { tell } from './art.js';
import { blend } from './mix.js';
import { TAU, RAD, clamp, mix, luck, wave, turn, sheet, list, cycle, fadeBar, quad } from './signal.js';

const iso = (cx, cy, s, lean, spin = 45) => {
  const [c, n] = [Math.cos(spin * RAD), Math.sin(spin * RAD)];
  const k = Math.sin(lean * RAD);
  return (x, y, z = 0) => [cx + (x * c - y * n) * s, cy + (x * n + y * c) * s * k - z * s * Math.cos(lean * RAD)];
};
/** Ruído macio de 0 a 1. */
const haze = (x, y, s = 0) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const e = (t) => t * t * (3 - 2 * t);
  const [a, b] = [e(x - i), e(y - j)];
  const g = (p, q) => luck(p * 1.7 + q * 57.3, s);
  return mix(mix(g(i, j), g(i + 1, j), a), mix(g(i, j + 1), g(i + 1, j + 1), a), b);
};
const hex = (L, i) => L.colors?.[((i % L.colors.length) + L.colors.length) % L.colors.length] ?? i % L.n;
const lit = (L, c, t) => (typeof c === 'string' ? blend(c, '#ffffff', clamp(t, 0, 1)) : c);
/** Só o pedaço da linha que cabe na área. */
function inside(P, pts) {
  const out = [];
  let run = [];
  for (const p of pts) {
    if (p[0] >= P.x && p[0] <= P.x + P.w && p[1] >= P.y && p[1] <= P.y + P.h) run.push(p);
    else if (run.length) out.push(run), (run = []);
  }
  if (run.length) out.push(run);
  return out.filter((r) => r.length > 1);
}
const spread = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => [mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]);

// ---- relevo: superfície com curvas de nível, placa e picos marcados -------------------------------------
export function massif(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P, k } = S;
  const lean = L.o.lean || 34;
  const N = clamp(Math.round(L.o.rills), 14, 64);
  const mode = Math.round(L.o.plan) % 3;
  const s = Math.min(P.w / 1.43, P.h / (1.43 * Math.sin(lean * RAD) + 0.5 * L.o.tall * Math.cos(lean * RAD)));
  const to = iso(P.x + P.w / 2, P.y + P.h * 0.5 + s * 0.17 * L.o.tall * Math.cos(lean * RAD), s, lean, 45 + (L.o.spin || 0));
  const H = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const [u, v] = [i / N, j / N];
    const d = D.at(clamp(u, 0.001, 0.999), clamp(v, 0.001, 0.999), true) ?? 0;
    const edge = Math.min(1, Math.min(u, v, 1 - u, 1 - v) * 7);
    const fine = haze(u * 9, v * 9, 3) * 0.6 + haze(u * 23, v * 23, 5) * 0.4;
    H.push(clamp(d ** 1.25 * (0.55 + 0.7 * fine) * (0.25 + 0.75 * edge) + 0.05 * fine + 0.03 * wave(L, u + v), 0, 1.2));
  }
  const top = Math.max(...H) || 1;
  const h = (i, j) => H[j * (N + 1) + i] / top;
  const at = (i, j, up = 0) => to(i / N - 0.5, j / N - 0.5, h(i, j) * 0.5 * L.o.tall + up);
  const tip = (i, j) => tell(L, D, ...D.near(Math.min(0.999, i / N), Math.min(0.999, j / N)));
  const w = 1.5 * L.u * L.o.weight;
  const deep = 0.06;
  if (mode === 0) {
    // a lateral da placa
    for (const [a, b] of [[(i) => at(i, N), (i) => to(i / N - 0.5, 0.5, -deep)], [(i) => at(N, i), (i) => to(0.5, i / N - 0.5, -deep)]]) {
      const c = blend(hex(L, 0), L.bg || '#000000', 0.55);
      L.push({ k: 'poly', p: [...Array.from({ length: N + 1 }, (_, i) => a(i)), ...Array.from({ length: N + 1 }, (_, i) => b(N - i))], c: typeof hex(L, 0) === 'string' ? c : 0, solid: true });
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = (h(i, j) + h(i + 1, j) + h(i, j + 1) + h(i + 1, j + 1)) / 4;
    const slope = clamp((h(i, j) - h(i + 1, j + 1)) * 3.2 + 0.5, 0, 1);
    const c = shade(L, clamp(q, 0, 0.999));
    const [a, b, e, f] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    const o = (i + j) / (2 * N) * 0.6;
    if (mode === 0) L.push({ k: 'poly', p: [a, b, e, f], c, see: clamp(0.16 + 0.9 * q + 0.5 * (slope - 0.4), 0.1, 1), solid: true, o, tip: tip(i, j) });
    else if (mode === 1) L.push({ k: 'dot', x: a[0], y: a[1], r: w * (0.8 + 1.3 * q), c, solid: true, o, tip: tip(i, j) });
    else { L.push({ k: 'line', p: [a, b], w: w * 0.7, c, see: 0.35 + 0.65 * q, o }); L.push({ k: 'line', p: [a, f], w: w * 0.7, c, see: 0.35 + 0.65 * q, o }); if (q > 0.34 && (i + j) % 2 === 0) { const g = to(i / N - 0.5, j / N - 0.5, 0); L.push({ k: 'line', flat: true, p: [g, a], w: w * 1.5, c, c2: lit(L, c, 0.3), from: 'b', o, tip: tip(i, j) }); } }
    if (mode < 2) {
      // curvas de nível
      const steps = clamp(Math.round(L.o.levels), 2, 40);
      const z = [h(i, j), h(i + 1, j), h(i + 1, j + 1), h(i, j + 1)];
      const pts = [a, b, e, f];
      for (let m = Math.ceil(Math.min(...z) * steps); m <= Math.max(...z) * steps; m++) {
        const y = m / steps;
        const hit = [];
        for (let r = 0; r < 4; r++) { const [p, t] = [z[r], z[(r + 1) % 4]]; if ((p < y) !== (t < y)) { const g = (y - p) / (t - p); hit.push([mix(pts[r][0], pts[(r + 1) % 4][0], g), mix(pts[r][1], pts[(r + 1) % 4][1], g)]); } }
        if (hit.length > 1) L.push({ k: 'line', p: hit.slice(0, 2), w: w * 0.8, c: shade(L, clamp(y + 0.2, 0, 0.999)), see: 0.85, o });
      }
    }
  }
  // os maiores valores viram marcos
  const picks = [];
  for (let j = 2; j < N - 1; j++) for (let i = 2; i < N - 1; i++) picks.push([h(i, j), i, j]);
  picks.sort((a, b) => b[0] - a[0]);
  const got = [];
  for (const p of picks) { if (got.length >= clamp(Math.round(L.o.links ?? 5) || 5, 1, 12)) break; if (got.every((g) => Math.hypot(g[1] - p[1], g[2] - p[2]) > N * 0.2)) got.push(p); }
  got.forEach(([, i, j], n) => {
    const [a, b] = [at(i, j), at(i, j, 0.13)];
    const c = L.n - 1 - (n % Math.min(2, L.n));
    L.push({ k: 'line', p: [a, b], w: w * 1.2, c, from: 'b', o: 0.7 });
    L.push({ k: 'dot', x: b[0], y: b[1], r: w * 3.4, c, solid: true, o: 0.75, tip: tip(i, j) });
    if (L.o.axis) k.text(b[0] + w * 6, b[1] + k.T * 0.25, k.fit(tip(i, j)?.filter(Boolean)[0] || '', P.w * 0.2, k.T * 0.8, 600), { s: k.T * 0.8, w: 600, c });
  });
}

// ---- espaço aéreo: distância do centro é o valor --------------------------------------------------------
export function airspace(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [cx, cy] = [P.x + P.w * 0.58, P.y + P.h * 0.08];
  const R = Math.hypot(P.w * 0.58, P.h * 0.92);
  const w = 1.7 * L.u * L.o.weight;
  const put = (pts, more) => inside(P, pts).forEach((p) => L.push({ k: 'line', p, w, ...more }));
  const rings = clamp(Math.round(L.o.levels), 2, 14);
  const spin = turn(L) * TAU;
  for (let i = 1; i <= rings; i++) put(Array.from({ length: 181 }, (_, a) => [cx + Math.cos((a / 180) * TAU) * (R * i) / rings, cy + Math.sin((a / 180) * TAU) * (R * i) / rings]), { c: 'fg', see: 0.75 });
  const m = clamp(Math.round(L.o.rills), 3, 48);
  for (let i = 0; i < m; i++) { const a = (i / m) * TAU + 0.1; put(spread([cx + Math.cos(a) * R * 0.03, cy + Math.sin(a) * R * 0.03], [cx + Math.cos(a) * R, cy + Math.sin(a) * R], 90), { c: hex(L, 1), see: 0.8 }); }
  // o feixe
  const beam = spin + 1.2;
  for (let i = 0; i < 14; i++) { const [a, b] = [beam - (i / 14) * 0.5, beam - ((i + 1) / 14) * 0.5]; const z = R * 0.96; const p = [[cx, cy], [cx + Math.cos(a) * z, cy + Math.sin(a) * z], [cx + Math.cos(b) * z, cy + Math.sin(b) * z]].map(([x, y]) => [clamp(x, P.x, P.x + P.w), clamp(y, P.y, P.y + P.h)]); quad(L, p, hex(L, 2), { solid: true, see: 0.16 * (1 - i / 14) * L.o.sheer }); }
  const spots = q.map((d, i) => {
    // a direção é a ordem; só vale o leque que cabe na folha
    const a = mix(-0.08, Math.PI + 0.08, ((i * 0.618034) % 1));
    const reach = Math.min(R, Math.cos(a) > 0 ? (P.x + P.w - cx) / Math.max(0.02, Math.cos(a)) : (cx - P.x) / Math.max(0.02, -Math.cos(a)), Math.sin(a) > 0 ? (P.y + P.h - cy) / Math.max(0.02, Math.sin(a)) : (cy - P.y) / Math.max(0.02, -Math.sin(a)));
    const r = reach * (0.12 + 0.8 * Math.sqrt(d));
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a];
  });
  const by = [...spots.keys()].sort((a, b) => spots[a][2] - spots[b][2]);
  // rotas: ligam vizinhos de direção
  for (let r = 0; r < 3; r++) {
    const path = by.filter((_, i) => i % 3 === r).map((i) => spots[i]);
    for (let i = 1; i < path.length; i++) L.push({ k: 'line', p: [path[i - 1].slice(0, 2), path[i].slice(0, 2)], w: w * 1.1, c: hex(L, r + 3), see: 0.9, dashed: r === 1, from: 'l', o: i / path.length });
  }
  const T = k.T * 0.78;
  spots.forEach(([x, y], i) => {
    const c = i % L.n;
    const z = 6.5 * L.u * L.o.weight;
    if (i % 3 === 0) quad(L, [[x, y - z * 1.2], [x + z * 1.1, y + z * 0.8], [x - z * 1.1, y + z * 0.8]], c, { solid: true, o: wait(i, n), tip: S.tip(i) });
    else { L.push({ k: 'line', sharp: true, p: [[x - z, y - z], [x + z, y - z], [x + z, y + z], [x - z, y + z], [x - z, y - z]], w: w * 1.4, c, o: wait(i, n) }); L.push({ k: 'dot', x, y, r: z * 0.4, c, solid: true, tip: S.tip(i), o: wait(i, n) }); }
    if (!L.o.axis || !names[i]) return;
    const left = x > P.x + P.w * 0.8;
    const [tx, ty] = [clamp(x + (left ? -1 : 1) * z * 3.4, P.x, P.x + P.w), clamp(y - z * 3.2, P.y + T * 1.1, P.y + P.h - T * 1.2)];
    L.push({ k: 'line', p: [[x, y], [tx, ty]], w: w * 0.9, c });
    k.text(tx + (left ? -z : z) * 0.5, ty, k.fit(names[i], P.w * 0.2, T, 600), { s: T, w: 600, al: left ? 'r' : 'l', c });
    k.text(tx + (left ? -z : z) * 0.5, ty + T * 1.1, L.fmt(v[i]), { s: T, w: 600, al: left ? 'r' : 'l', c });
  });
}

// ---- placa de circuito: cada item é um chip, o tamanho é o valor -------------------------------------------
export function board(L) {
  const S = list(L, 28, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const w = 1.5 * L.u * L.o.weight;
  const rows = [];
  for (let i = 0, r = 0; i < n; r++) { const c = [3, 2, 3, 1, 4, 2][r % 6]; rows.push(q.slice(i, i + c).map((_, j) => i + j)); i += c; }
  const rh = P.h / rows.length;
  const unit = Math.min(rh * 0.98, P.w * 0.17);
  const mid = P.x + P.w / 2;
  const chips = [];
  rows.forEach((row, r) => {
    const sizes = row.map((i) => unit * (0.5 + 0.55 * Math.sqrt(q[i])));
    const gap = unit * 0.3;
    let x = mid - (sizes.reduce((a, b) => a + b, 0) + gap * (row.length - 1)) / 2;
    row.forEach((i, j) => { const z = sizes[j]; chips.push({ i, x, y: P.y + (r + 0.5) * rh - z * 0.52, w: z, h: z * 1.04, r, end: j === 0 ? -1 : j === row.length - 1 ? 1 : 0, only: row.length === 1 }); x += z + gap; });
  });
  // trilhos: saem do chip da ponta, sobem pela borda e voltam
  const lanes = clamp(Math.round(L.o.rills), 1, 24);
  chips.forEach((c) => {
    for (const m of c.only ? [-1, 1] : c.end ? [c.end] : []) for (let t = 0; t < lanes; t++) {
      const y0 = c.y + ((t + 0.5) / lanes) * c.h;
      const x0 = m > 0 ? c.x + c.w : c.x;
      const far = mix(mid + m * P.w * 0.28, mid + m * P.w * 0.495, (t + (c.r % 3) * 0.33) / lanes);
      const to = chips.filter((o) => o.end === m || o.only)[(c.r + 1) % rows.length] || c;
      const y1 = to.y + ((t + 0.5) / lanes) * to.h;
      const x1 = m > 0 ? to.x + to.w : to.x;
      const rad = Math.min(unit * 0.16, Math.abs(y1 - y0) / 2);
      const dy = Math.sign(y1 - y0) || 1;
      const p = [[x0, y0], [far - m * rad, y0]];
      for (let a = 1; a <= 5; a++) { const g = (a / 5) * Math.PI / 2; p.push([far - m * rad + m * rad * Math.sin(g), y0 + dy * rad * (1 - Math.cos(g))]); }
      for (let a = 0; a <= 5; a++) { const g = (a / 5) * Math.PI / 2; p.push([far - m * rad * (1 - Math.cos(g)), y1 - dy * rad * (1 - Math.sin(g))]); }
      p.push([x1, y1]);
      L.push({ k: 'line', p, w: w * (0.7 + 0.9 * luck(t, c.i)), c: hex(L, Math.floor((t / lanes) * 2 + c.i)), see: 0.9, from: 'l', o: wait(c.i, n) * 0.6 });
    }
  });
  // trilhos entre as fileiras
  for (let r = 1; r < rows.length; r++) { const [a, b] = [chips.filter((c) => c.r === r - 1), chips.filter((c) => c.r === r)]; for (const c of a) { const d = b.reduce((m, o) => (Math.abs(o.x + o.w / 2 - c.x - c.w / 2) < Math.abs(m.x + m.w / 2 - c.x - c.w / 2) ? o : m)); const m = 7; for (let t = 0; t < m; t++) L.push({ k: 'line', p: [[mix(c.x, c.x + c.w, (t + 0.5) / m), c.y + c.h], [mix(c.x, c.x + c.w, (t + 0.5) / m), mix(c.y + c.h, d.y, 0.5)], [mix(d.x, d.x + d.w, (t + 0.5) / m), mix(c.y + c.h, d.y, 0.5)], [mix(d.x, d.x + d.w, (t + 0.5) / m), d.y]], w, c: hex(L, t), see: 0.9, o: 0.2 }); } }
  chips.forEach((c) => {
    const o = wait(c.i, n);
    const pins = 8;
    for (let t = 0; t < pins; t++) for (const [x, y] of [[c.x - unit * 0.05, c.y + ((t + 0.5) / pins) * c.h], [c.x + c.w + unit * 0.05, c.y + ((t + 0.5) / pins) * c.h], [c.x + ((t + 0.5) / pins) * c.w, c.y - unit * 0.05], [c.x + ((t + 0.5) / pins) * c.w, c.y + c.h + unit * 0.05]]) L.push({ k: 'dot', x, y, r: unit * 0.018, c: 'fg', solid: true, o });
    L.push({ k: 'rect', x: c.x, y: c.y, w: c.w, h: c.h, c: 'bg', solid: true, tip: S.tip(c.i), o });
    // dentro: blocos com degradê; quanto maior o valor, mais acesos
    const z = c.i % 3 === 2 ? 1 : 2;
    for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) {
      if (z > 1 && luck(c.i, a * 2 + b) > 0.35 + q[c.i] * 0.7) continue;
      const t = luck(c.i * 3 + a, b) + turn(L);
      fadeBar(L, c.x + (a * c.w) / z, c.y + (b * c.h) / z, c.w / z + 0.3 * L.u, c.h / z + 0.3 * L.u, [cycle(L, t), lit(L, cycle(L, t + 0.18), 0.35), cycle(L, t + 0.42)], false, { tip: S.tip(c.i), o });
    }
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) L.push({ k: 'dot', x: c.x + ((a + 0.5) / 5) * c.w, y: c.y + ((b + 0.5) / 5) * c.h, r: unit * 0.012, c: 'fg', solid: true, see: 0.8, o });
    L.push({ k: 'line', sharp: true, p: [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h], [c.x, c.y]], w: w * 0.8, c: 'fg', see: 0.5, o });
    if (L.o.axis) k.text(c.x + c.w / 2, c.y + c.h + unit * 0.05 + k.T * 0.75, k.fit(names[c.i], c.w * 1.35, k.T * 0.66, 600), { s: k.T * 0.66, w: 600, al: 'c' });
  });
}

// ---- caixas de luz: o volume cresce com o valor, a luz anda por dentro ----------------------------------------
export function boxes(L) {
  const S = list(L, 12, L.o.sized ? 'up' : 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const m = clamp(Math.round(L.o.pieces) || 4, 1, n);
  const z = q.slice(0, m).map((d) => 0.3 + 0.7 * Math.sqrt(d));
  const near = 1 - 0.1 * (1 - L.o.gap);
  const wide = z.reduce((a, b, i) => a + b * (i < m - 1 ? near : 1), 0) || 1;
  const lean = L.o.lean || 28;
  const tall = 0.5 * Math.sin(lean * RAD) * 1.42 + L.o.tall * Math.cos(lean * RAD) * 0.62;
  const s = Math.min(P.w / wide, P.h / (Math.max(...z) * tall * 1.22));
  let x = P.x + (P.w - s * wide) / 2;
  const base = P.y + P.h * 0.5 + (Math.max(...z) * s * tall) / 2;
  const F = clamp(Math.round(L.o.rills), 4, 32);
  const ink = L.bg || '#000000';
  z.forEach((d, i) => {
    const w = d * s;
    const half = w / 1.42;
    const to = iso(x + w / 2, base - half * 0.71 * Math.sin(lean * RAD), half, lean, 45);
    x += w * near;
    const H = L.o.tall * 0.62;
    const face = (get, side) => {
      for (let a = 0; a < F; a++) for (let b = 0; b < F; b++) {
        const [u, t] = [(a + 0.5) / F, (b + 0.5) / F];
        const g = haze(u * 1.7 + i * 3.1 + side * 7 + turn(L) * 0, t * 1.7 + side * 5 + 0.6 * wave(L, side * 0.3), 9);
        const lightAt = haze(u * 1.5 + i * 2 + side * 3, t * 1.5 + 4 + 0.4 * wave(L, 0.5), 21);
        let c = cycle(L, g * 0.8 * Math.max(0.1, L.o.bend) + i * 0.12);
        if (typeof c === 'string') { if (lightAt > 0.56) c = blend(c, '#ffffff', clamp((lightAt - 0.56) * 3.4 * L.o.shine, 0, 0.94)); if (side && lightAt < 0.42) c = blend(c, ink, clamp((0.42 - lightAt) * 4 * (side === 2 ? 1.2 : 0.8), 0, 0.96)); }
        const e = 0.06 / F;
        quad(L, [get(a / F - e, b / F - e), get((a + 1) / F + e, b / F - e), get((a + 1) / F + e, (b + 1) / F + e), get(a / F - e, (b + 1) / F + e)], c, { solid: true, o: wait(i, m), tip: S.tip(i) });
      }
    };
    face((a, b) => to(a - 0.5, b - 0.5, H), 0);
    face((a, b) => to(a - 0.5, 0.5, H * (1 - b)), 1);
    face((a, b) => to(0.5, 0.5 - a, H * (1 - b)), 2);
    if (L.o.axis) { const [tx, ty] = to(-0.5, -0.5, H); k.text(tx, ty - k.T * 1.3, k.fit(names[i], w * 1.05, k.T * 0.9, 600), { s: k.T * 0.9, w: 600, al: 'c' }); k.text(tx, ty - k.T * 0.3, L.fmt(v[i]), { s: k.T * 0.9, w: 500, al: 'c' }); }
  });
}

// ---- torre: cada célula da fachada é um valor --------------------------------------------------------------
export function voxels(L) {
  const S = sheet(L, { most: 40, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const lean = L.o.lean || 26;
  const N = clamp(Math.round(L.o.levels), 3, 24);
  const M = clamp(Math.round(L.o.rills), 6, 48);
  const tall = 1.15 * L.o.tall;
  const s = Math.min(P.w / 1.75, P.h / (1.5 * Math.sin(lean * RAD) + (tall + 0.12) * Math.cos(lean * RAD)));
  const to = iso(P.x + P.w / 2, P.y + P.h / 2 + (tall / 2) * s * Math.cos(lean * RAD), s, lean, 45 + (L.o.spin || 0) * 0.4);
  const e = 0.004;
  for (const side of [0, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const u = (side ? i + N : i + 0.5) / (2 * N);
    const [x, y] = [Math.min(0.999, u), (j + 0.5) / M];
    const v = (D.at(x, y) ?? 0) + 0.06 * wave(L, u + y);
    const r = luck(i + side * 40, j);
    const z0 = tall * (1 - (j + 1) / M);
    const z1 = tall * (1 - j / M) - (tall / M) * L.o.gap;
    // a base se desfaz
    if (y > 0.72 && r < (y - 0.72) * 2.4 * (1 - v)) continue;
    const out = r > 0.8 ? 0.07 * v : 0;
    const g = (a, z) => (side ? to(0.5 + out, 0.5 - a, z) : to(a - 0.5, 0.5 + out, z));
    const [a, b] = [i / N + e, (i + 1) / N - L.o.gap / N];
    const p = [g(a, z1), g(b, z1), g(b, z0), g(a, z0)];
    const o = y * 0.7;
    const tip = tell(L, D, ...D.near(x, Math.min(0.999, y)));
    if (v > 0.3 + 0.3 * r) quad(L, p, shade(L, clamp(v, 0, 0.999)), { solid: true, see: side ? 1 : 0.72, o, tip });
    else {
      // célula baixa: só a trama
      for (let t = 0; t < 3; t++) for (let h = 0; h < 2; h++) { const [x0, y0] = g(mix(a, b, (t + 0.5) / 3), mix(z0, z1, (h + 0.5) / 2)); L.push({ k: 'dot', x: x0, y: y0, r: (s / N) * 0.045, c: 'fg', solid: true, see: 0.35 + 0.5 * r, o, tip }); }
    }
  }
  // o telhado de pontos
  const Q = 30;
  for (let i = 0; i <= Q; i++) for (let j = 0; j <= Q; j++) { const [u, t] = [i / Q, j / Q]; const hh = 0.1 * (haze(u * 3 + turn(L) * 0, t * 3 + 0.5 * wave(L), 2) - 0.3); const [x, y] = to((u - 0.5) * 1.22, (t - 0.5) * 1.22, tall + 0.08 + hh); L.push({ k: 'rect', x: x - s * 0.007, y: y - s * 0.004, w: s * 0.015, h: s * 0.008, c: 'fg', solid: true, see: 0.8, o: 0.75 }); }
}

// ---- colunas acesas: cartões empilhados, a altura é o valor ---------------------------------------------------
export function glowcards(L) {
  const S = list(L, 48, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const C = clamp(Math.round(L.o.levels), 1, Math.min(n, 12));
  const cw = P.w / C;
  const w = cw * (1 - L.o.gap);
  const per = Math.ceil(n / C);
  if (L.o.glow > 0) for (let c = 0; c < C; c++) for (let j = 0; j < 7; j++) L.push({ k: 'soft', x: P.x + (c + 0.5) * cw, y: P.y + ((j + 0.5) / 7) * P.h, r: cw * 0.95, c: cycle(L, c * 0.29 + (j / 7) * L.o.bend * 0.8 + turn(L)), see: 0.3 * L.o.glow });
  for (let c = 0; c < C; c++) {
    const own = q.slice(c * per, (c + 1) * per);
    if (!own.length) continue;
    const sum = own.reduce((a, b) => a + 0.12 + b, 0);
    let y = P.y;
    own.forEach((d, j) => {
      const h = ((0.12 + d) / sum) * P.h;
      const i = c * per + j;
      const t = (y - P.y) / P.h;
      const base = cycle(L, c * 0.29 + t * L.o.bend * 0.8 + turn(L));
      const next = cycle(L, c * 0.29 + (t + h / P.h) * L.o.bend * 0.8 + turn(L));
      const x = P.x + c * cw + (cw - w) / 2;
      const dark = typeof base === 'string' ? blend(base, L.bg || '#000000', 0.42 * L.o.sheer) : base;
      fadeBar(L, x, y, w, h + 0.4 * L.u, [lit(L, base, 0.5 * L.o.shine), base, next, dark], false, { o: wait(i, n) * 0.6, tip: S.tip(i) });
      if (typeof base !== 'string' && L.o.sheer > 0) for (let e = 0; e < 4; e++) { const at = 0.56 + e * 0.11; L.push({ k: 'rect', x, y: y + h * at, w, h: h * (1 - at), c: 'bg', solid: true, see: Math.min(0.9, 0.15 * L.o.sheer), o: wait(i, n) * 0.6 }); }
      L.push({ k: 'rect', x, y, w, h: Math.max(0.8 * L.u, 1.6 * L.u * L.o.weight), c: '#ffffff', solid: true, see: 0.5 * L.o.shine, o: wait(i, n) * 0.6 });
      const T = Math.min(k.T * 0.8, h * 0.5);
      if (L.o.axis && T > 6 * L.u) { k.text(x + w * 0.05, y + T * 1.25, k.fit(names[i], w * 0.62, T, 600), { s: T, w: 600, c: '#ffffff' }); k.text(x + w * 0.95, y + T * 1.25, L.fmt(v[i]), { s: T, w: 600, al: 'r', c: '#ffffff' }); }
      y += h;
    });
  }
}

// ---- gel: cada coluna corre até onde o valor deixa -------------------------------------------------------------
export function gelrun(L) {
  const S = sheet(L, { most: 60, left: false });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.levels), 2, 40);
  const cw = P.w / C;
  const w = cw * (1 - L.o.gap);
  const hues = clamp(Math.round(L.o.pieces) || 3, 1, C);
  for (let c = 0; c < C; c++) {
    const u = (c + 0.5) / C;
    const hue = hex(L, Math.floor((c / C) * hues));
    const sum = Array.from({ length: 8 }, (_, i) => D.at(u, (i + 0.5) / 8) ?? 0).reduce((a, b) => a + b, 0) / 8;
    const top = P.y + P.h * (0.02 + 0.32 * luck(c, 3) * L.o.bend);
    const end = Math.min(P.y + P.h, top + P.h * (0.5 + 0.5 * sum));
    const h = end - top;
    const x = P.x + c * cw + (cw - w) / 2;
    const M = clamp(Math.round(L.o.rills), 4, 60);
    const ink = L.bg || '#000000';
    const dim = (t) => (typeof hue === 'string' ? (t < 0.5 ? blend(ink, hue, t * 2) : blend(hue, '#ffffff', (t - 0.5) * 1.7)) : hue);
    let y = top;
    let i = 0;
    while (y < end - 0.5 && i < 200) {
      const t = (y - top) / h;
      const v = D.at(u, clamp(t, 0, 0.999), true) ?? 0;
      const z = Math.min(end - y, (h / M) * (0.25 + 1.9 * luck(i, c)));
      const on = luck(i * 3, c + 9) < 0.3 + 0.45 * v;
      const q = on ? 0.52 + 0.45 * v * L.o.shine : 0.1 + 0.42 * v * (0.4 + luck(i, c + 4));
      const e = t > 0.9 ? 1 - (t - 0.9) * 6 : 1;
      const tip = tell(L, D, ...D.near(u, clamp(t, 0, 0.999)));
      fadeBar(L, x, y, w, z + 0.4 * L.u, [dim(q * 0.75 * e), dim(q * e), dim(q * 0.8 * e)], false, { o: t * 0.7, tip });
      if (on && L.o.glow > 0) L.push({ k: 'soft', x: x + w / 2, y: y + z / 2, r: w * 0.85, c: hue, see: 0.32 * v * L.o.glow * e });
      if (on) L.push({ k: 'rect', x, y: y + z * 0.3, w, h: Math.max(1.2 * L.u, z * 0.24), c: '#ffffff', solid: true, see: clamp((0.25 + 0.75 * v) * L.o.shine * e, 0, 1), o: t * 0.7 });
      y += z;
      i++;
    }
  }
}

// ---- fitas de onda: uma por linha da tabela, feitas de barrinhas ---------------------------------------------------
export function waveribbons(L) {
  const S = sheet(L, { most: 12, left: false });
  if (!S) return;
  const { D, P } = S;
  const R = clamp(Math.round(L.o.levels), 1, 9);
  const C = clamp(Math.round(L.o.pieces) || 14, 4, 80);
  const M = clamp(Math.round(L.o.rills), 4, 40);
  const cw = P.w / C;
  const band = P.h / R;
  const thick = band * 0.52 * L.o.weight;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const [u, y] = [(c + 0.5) / C, (r + 0.5) / R];
    const v = D.at(u, y, true) ?? 0;
    const mid = P.y + (r + 0.5) * band - (v - 0.5) * band * 0.75 * L.o.tall + Math.sin(u * TAU * 1.1 + r * 1.9 + turn(L) * TAU) * band * 0.24 * L.o.bend;
    const h = thick * (0.72 + 0.5 * v);
    const x = P.x + c * cw;
    let a = mid - h / 2 + (luck(c, r) - 0.5) * band * 0.12;
    const tip = tell(L, D, ...D.near(u, y));
    for (let i = 0; i < M; i++) {
      const z = (h / M) * (0.35 + 1.3 * luck(i, c + r * 9));
      const t = luck(i * 7 + r, c);
      const pick = t < 0.52 ? '#ffffff' : cycle(L, t * 2.3 + v);
      const see = 0.2 + 0.8 * haze(i * 0.5 + c, r * 3 + c * 0.4, 4) * (0.6 + 0.6 * v);
      L.push({ k: 'rect', x, y: a, w: cw * (1 - L.o.gap), h: z * 0.86, c: pick, solid: true, see: clamp(see, 0.12, 1), o: u * 0.7, tip });
      a += z;
    }
  }
}

// ---- mola: cada meia onda tem a altura do seu valor ----------------------------------------------------------------
export function spring(L) {
  const S = list(L, 14, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const mid = P.y + P.h * 0.5;
  const far = [P.x + P.w * 0.98, mid];
  const w = 3 * L.u * L.o.weight;
  const squeeze = 1 + 0.9 * L.o.bend;
  const X = (t) => P.x + (1 - (1 - t) ** squeeze) * P.w * 0.96;
  const A = P.h * 0.43;
  const Y = (t, late) => { const p = clamp(t * n - late, -0.99, n - 0.001); const i = Math.max(0, Math.floor(p)); const f = p - Math.floor(p); return mid - (i % 2 ? -1 : 1) * Math.sin(f * Math.PI) * q[Math.min(n - 1, i)] * A * (1 - 0.55 * t * L.o.bend) * (p < 0 ? -0.6 : 1); };
  const rays = clamp(Math.round(L.o.rills), 0, 40);
  for (let i = 0; i < rays; i++) { const a = mix(0.62, -0.62, (i + 0.5) / rays) * Math.PI; const d = [-Math.cos(a), Math.sin(a)]; inside(P, spread(far, [far[0] + d[0] * P.w * 1.4, far[1] + d[1] * P.w * 1.4], 120)).forEach((p) => L.push({ k: 'line', p, w: w * 0.34, c: 'fg', see: 0.6 })); }
  L.push({ k: 'line', p: [[P.x, mid], far], w: w * 0.5, c: 'fg' });
  const M = clamp(Math.round(L.o.pieces) || 90, 20, 400);
  for (let i = 0; i < M; i++) { const t = (i + 0.5) / M; const x = X(t); L.push({ k: 'line', p: [[x, mid], [x, Y(t, 0)]], w: w * 0.36, c: hex(L, 0), see: 0.85, from: 'b', o: t * 0.7, tip: S.tip(Math.min(n - 1, Math.floor(t * n))) }); }
  const late = 0.5 + 0.12 * wave(L);
  for (const [l, c, z] of [[0, 0, 1.2], [late, 1, 2.4]]) { const p = Array.from({ length: 241 }, (_, i) => [X(i / 240), Y(i / 240, l) + (l ? 0 : 0)]); L.push({ k: 'line', p, w: w * z, c: hex(L, c), from: 'l', o: 0.2 }); if (l) L.push({ k: 'line', p, w: w * z * 0.36, c: lit(L, hex(L, 2), 0.35), from: 'l', o: 0.2 }); }
  q.forEach((d, i) => { const t = (i + 0.5) / n; const [x, y] = [X(t), Y(t, 0)]; L.push({ k: 'dot', x, y, r: w * 1.9, c: hex(L, 2), solid: true, tip: S.tip(i), o: t }); if (L.o.axis && names[i] && (i < 7 || q[i] > 0.5)) k.text(x, y + (i % 2 ? 1.5 : -0.7) * k.T, k.fit(names[i], P.w * 0.18, k.T * 0.82, 600), { s: k.T * 0.82, w: 600, al: i ? 'c' : 'l' }); });
}

// ---- clarões: raio por item, pixels nas direções mais fortes ----------------------------------------------------------
export function flares(L) {
  const S = list(L, 72, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const R = Math.min(P.w, P.h) * 0.49;
  const N = clamp(Math.round(L.o.rills), 9, 60) | 1;
  const s = (R * 2) / N;
  const go = turn(L) * TAU;
  const w = 1.6 * L.u * L.o.weight;
  const ray = q.map((d, i) => ({ a: (i / n) * TAU - Math.PI / 2, r: R * (0.24 + 0.76 * d), i }));
  ray.forEach(({ a, r, i }) => {
    const p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    L.push({ k: 'line', p: [[cx, cy], p], w, c: hex(L, 1), see: 0.85, from: 'l', o: wait(i, n), tip: S.tip(i) });
    L.push({ k: 'dot', x: p[0], y: p[1], r: w * 2.1, c: hex(L, 2), solid: true, o: wait(i, n), tip: S.tip(i) });
  });
  const arms = clamp(Math.round(L.o.levels), 1, 12);
  // junta por direção: o braço cresce com o que cai nele
  const pull = Array.from({ length: arms }, (_, b) => { const own = q.filter((_, i) => Math.floor((i / n) * arms) === b); return own.length ? own.reduce((x, y) => x + y, 0) / own.length : 0; });
  const most = Math.max(...pull) || 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, y] = [(i - (N - 1) / 2) * s, (j - (N - 1) / 2) * s];
    const d = Math.hypot(x, y) / R;
    const a = ((Math.atan2(y, x) + Math.PI / 2 + TAU + go * 0.0) % TAU) / TAU;
    const b = Math.floor(a * arms);
    const off = Math.abs(((a * arms) % 1) - 0.5) * 2;
    const reach = (pull[b] / most) * L.o.bend;
    const v = clamp(1.25 - d * 6, 0, 1) + clamp(1.05 - off * (0.7 + d * 2.8), 0, 1) * clamp(1.15 - d / Math.max(0.1, reach), 0, 1) - 0.1 * luck(i, j) + 0.05 * wave(L, d);
    if (v < 0.24) continue;
    L.push({ k: 'rect', x: cx + x - s / 2, y: cy + y - s / 2, w: s + 0.3 * L.u, h: s + 0.3 * L.u, c: shade(L, clamp(1 - v, 0, 0.999)), solid: true, see: clamp(0.42 + v * 0.7, 0, 1), from: 'c', o: d * 0.6 });
  }
  if (L.o.axis) ray.forEach(({ a, r, i }) => { if (n > 26 && q[i] < 0.55) return; const c = Math.cos(a); k.text(cx + c * (r + w * 6), cy + Math.sin(a) * (r + w * 6) + k.T * 0.26, k.fit(names[i], P.w * 0.16, k.T * 0.72, 600), { s: k.T * 0.72, w: 600, al: Math.abs(c) < 0.2 ? 'c' : c > 0 ? 'l' : 'r' }); });
}

// ---- arcos sobre a grade: a altura de cada arco é o valor -----------------------------------------------------------------
export function arcgrid(L) {
  const S = list(L, 24, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const foot = P.h * 0.15;
  const B = { x: P.x, y: P.y, w: P.w, h: P.h - foot };
  const w = 2 * L.u * L.o.weight;
  const G = clamp(Math.round(L.o.levels), 2, 24);
  const M = Math.max(2, Math.round((G * B.h) / B.w));
  // a massa de pontos atrás
  const C = clamp(Math.round(L.o.rills) * 2, 20, 120);
  const s = B.w / C;
  for (let j = 0; j < B.h / s - 0.5; j++) for (let i = 0; i < C; i++) if (haze(i * 0.11 + 3, j * 0.13, 6) > 0.56) L.push({ k: 'rect', x: B.x + i * s, y: B.y + j * s, w: s * 0.62, h: s * 0.62, c: hex(L, 0), solid: true, see: 0.85, o: 0.1 });
  for (let i = 0; i <= G; i++) L.push({ k: 'line', p: [[B.x + (i / G) * B.w, B.y], [B.x + (i / G) * B.w, B.y + B.h]], w: w * (i % G ? 0.7 : 1.6), c: hex(L, 1), see: 0.9 });
  for (let i = 0; i <= M; i++) L.push({ k: 'line', p: [[B.x, B.y + (i / M) * B.h], [B.x + B.w, B.y + (i / M) * B.h]], w: w * (i % M ? 0.7 : 1.6), c: hex(L, 1), see: 0.9, dashed: i % 2 === 1 });
  L.push({ k: 'line', p: [[B.x + B.w / 2, B.y], [B.x + B.w / 2, B.y + B.h]], w: w * 1.2, c: hex(L, 2) });
  L.push({ k: 'line', p: [[B.x, B.y + B.h * 0.58], [B.x + B.w, B.y + B.h * 0.58]], w: w * 1.2, c: hex(L, 2), dashed: true });
  q.forEach((d, i) => {
    const e = (luck(i, 1) - 0.5) * 0.08;
    const [a, b] = [[B.x + B.w * (0.17 + e), B.y + B.h * (0.66 + luck(i, 2) * 0.1)], [B.x + B.w * (0.83 - e * 0.7), B.y + B.h * (0.66 + luck(i, 3) * 0.1)]];
    const top = d * B.h * 0.62 * L.o.bend;
    const p = Array.from({ length: 61 }, (_, t) => { const u = t / 60; return [mix(a[0], b[0], u), Math.max(B.y, mix(a[1], b[1], u) - 4 * u * (1 - u) * top)]; });
    const c = L.o.colorBy === 'value' ? shade(L, clamp(d, 0, 0.999)) : 'fg';
    if (L.o.glow > 0) L.push({ k: 'line', p, w: w * 5, c, see: 0.13 * L.o.glow, from: 'l', o: wait(i, n) });
    L.push({ k: 'line', p, w: w * 1.5, c, from: 'l', o: wait(i, n), tip: S.tip(i) });
    for (const [x, y, z] of [[...a, 4], [...b, 5]]) for (let j = 0; j < 3; j++) L.push({ k: 'dot', x: clamp(x + (luck(i, z + j) - 0.5) * B.w * 0.16, B.x, B.x + B.w), y: clamp(y + (luck(i, z + j + 8) - 0.5) * B.h * 0.3, B.y, B.y + B.h), r: w * 1.8, c: hex(L, 3 + j), solid: true, o: 0.3 });
    if (L.t != null) { const u = (L.t + luck(i, 5)) % 1; const z = p[Math.round(u * 60)]; L.push({ k: 'dot', x: z[0], y: z[1], r: w * 2.4, c: hex(L, 3), solid: true }); }
  });
  // embaixo: o valor de cada um em barra
  const m = Math.min(n, 12);
  const cw = P.w / m;
  for (let i = 0; i < m; i++) {
    const y = P.y + P.h - foot * 0.62;
    L.push({ k: 'rect', x: P.x + i * cw, y, w: cw * 0.86 * Math.max(0.06, q[i]), h: foot * 0.24, c: hex(L, i + 2), solid: true, from: 'l', o: wait(i, m), tip: S.tip(i) });
    if (L.o.axis) { k.text(P.x + i * cw, P.y + P.h - foot * 0.06, k.fit(names[i], cw * 0.9, k.T * 0.66, 600), { s: k.T * 0.66, w: 600 }); k.text(P.x + i * cw, y - k.T * 0.3, L.fmt(v[i]), { s: k.T * 0.66, w: 600 }); }
  }
}
