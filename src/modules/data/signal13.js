// Cartazes de dado, sexta parte: o respingo em malha de pontos e os cubos de luz.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck, wave } from './signal.js';
import { hex, tint, ease, lump } from './signal7.js';
import { page } from './signal8.js';
import { onLight } from './signal11.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));

// ---- respingo: malha de pontos que se deforma; a coluna mais alta da tabela levanta o jato -------------------------------------------
export function splash(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const [low, mid, gold] = [0, 1, 2].map((i) => hex(L, i));
  const w = L.u * L.o.weight;
  const side = Math.min(P.w * 0.6, P.h * 0.84);
  const [x0, y0] = [P.x + P.w * 0.5 - side * 0.46, P.y + P.h * 0.51 - side / 2];
  const X = (t) => x0 + t * side;
  const Y = (t) => y0 + (1 - t) * side;
  const Z = 0.42;
  const C = clamp(Math.round(L.o.rills), 10, 120);
  const R = clamp(Math.round(L.o.levels), 10, 90);
  const v = (a, b) => D.at(clamp(a, 0, 0.999), clamp(b, 0, 0.999), true) ?? 0;
  const top = v(0.02, 0.1) * 0.35 + 0.75;
  // cratera na esquerda, jato que sobe e entorta, resto quase parado
  const warp = (a, b) => {
    const far = a ** 1.32;
    const dig = 0.075 * Math.exp(-((far / 0.09) ** 2)) * L.o.tall;
    const jet = Math.exp(-(((far - 0.17) / 0.055) ** 2)) * b ** 7 * 0.44 * L.o.tall * top;
    const sway = 0.028 * (v(a, 1 - b) - 0.5) * L.o.bend;
    const lean = -jet * 0.18 + 0.05 * Math.sin(jet * 9 + 0.4) * Math.sign(jet);
    return [clamp(far + sway * b + lean * (jet > 0.03 ? 1 : 0), 0, 1), Z * b - dig * b ** 3 + jet + 0.012 * Math.sin(far * 14 + wave(L) * 2) * b * Math.exp(-far * 4) + wave(L, a) * 0.004];
  };
  // fundo da massa: mancha quente que some pra direita
  const a = rgbOf(low); const g = rgbOf(typeof L.ground === 'string' ? L.ground : '#000000');
  L.push({ k: 'field', x: X(0), y: Y(Z), w: side, h: side * Z, px: 300, ramp: L.colors, fill: (d, W, H) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [p, q] = [x / W, y / H]; const roof = p < 0.24 ? 0.3 * (1 - p / 0.24) * L.o.tall : 0; const t = q < roof ? 0 : Math.exp(-(((p - 0.13) / 0.4) ** 2)) * (0.75 + 0.35 * lump(p * 5, q * 4, 3)) * (0.7 + 0.3 * Math.min(1, (q - roof) * 5)); const i = (y * W + x) * 4; const n = (luck(i, 3) - 0.5) * 16; for (let e = 0; e < 3; e++) d[i + e] = clamp(mix(g[e], a[e], t * 0.8) + n * t, 0, 255); d[i + 3] = 255; } } });
  for (let i = 0; i <= C; i++) for (let j = 0; j <= R; j++) {
    const [p, q] = [i / C, j / R];
    const [x, y] = warp(p, q);
    const val = v(p, 1 - q);
    const dense = y > Z ? 1 : ease(clamp(1 - p * 1.5, 0, 1));
    const s = (2.1 + 2.1 * val) * w;
    const c = tint(tint(mid, gold, clamp(y / Z, 0, 1)), low, dense * 0.25 * (1 - y / Z));
    const tall = q > 0.8 && p > 0.2 ? 3.2 : 1;
    L.push({ k: 'rect', x: X(x) - s / 2, y: Y(y) - (s * tall) / 2, w: s, h: s * tall, c, solid: true, ...tell(L, D, ...D.near(Math.min(p, 0.999), Math.min(1 - q, 0.999))) });
  }
  // fios do jato
  for (let i = 0; i < 16; i++) { const p = 0.2 + (i / 15) * 0.13; const pts = []; for (let j = 60; j <= 90; j++) { const [x, y] = warp(p, j / 90); pts.push([X(x), Y(y)]); } L.push({ k: 'line', p: pts, c: tint(gold, low, 0.25 * luck(i, 1)), w: 1.1 * w, see: 0.85, ...tell(L, D, 0, D.near(p, 0)[1]) }); }
  for (let i = 0; i < 9; i++) { const s = 2.6 * w; L.push({ k: 'rect', x: X(0.14 + 0.12 * luck(i, 7) - 0.05), y: Y(0.5 + 0.3 * luck(i, 8)), w: s, h: s, c: gold, solid: true }); }
  // moldura, superfície e régua dupla
  const ln = (p, c = gold, z = 2.2) => L.push({ k: 'line', p, c, w: z * w, flat: true });
  ln([[X(0), Y(0)], [X(1), Y(0)], [X(1), Y(1)], [X(0), Y(1)], [X(0), Y(0) + w]]);
  ln([[X(0), Y(Z)], [X(1), Y(Z)]]);
  const T = side * 0.034 * L.o.zoom;
  const text = (x, y, t, more) => k.text(x, y, t, { s: T, al: 'c', b: 'm', c: gold, w: 700, ...more });
  const n = 20;
  for (let i = 0; i <= n; i++) { const t = i / n; const z = (i % 2 ? 0.012 : 0.022) * side; for (const [p, q] of [[[X(t), Y(0)], [X(t), Y(0) + z]], [[X(t), Y(1)], [X(t), Y(1) - z]], [[X(0), Y(t)], [X(0) - z, Y(t)]], [[X(1), Y(t)], [X(1) - z, Y(t)]]]) ln([p, q], gold, 1.8); }
  if (L.o.axis === false) return;
  const m = Math.min(11, D.C);
  for (let i = 0; i < m; i++) { const t = m > 1 ? i / (m - 1) : 0; const c = Math.round(t * (D.C - 1)); text(X(t), Y(0) + T * 1.35, k.fit(String(D.cols[c]), (side / m) * 0.95, T), tell(L, D, 0, c)); }
  for (let i = 0; i <= 10; i++) k.text(X(0) - T * 0.95, Y(i / 10), L.fmt(D.lo + ((D.hi - D.lo) * i) / 10), { s: T * 0.92, al: 'r', b: 'm', c: gold, w: 700 });
  k.text(X(0), P.y + T * 1.1, k.fit(D.rows.slice(0, 3).join(' '), side, T), { s: T, al: 'l', b: 'm', c: gold, w: 700 });
  k.text(X(0), P.y + T * 2.25, `${k.fit(String(D.cols[D.C - 1]), side * 0.4, T)}   ${L.fmt(D.raw[0]?.[D.C - 1] ?? 0)}`, { s: T, al: 'l', b: 'm', c: gold, w: 700 });
}

// ---- cubos de luz: cada linha é um cubo que cresce com o valor; as faces têm luz com grão ----------------------------------------------
export function glowblocks(L) {
  const S = page(L, { most: 12 });
  if (!S) return;
  const { D, P, k } = S;
  const cols = (L.colors || ['#ffffff']).map(rgbOf);
  const bg = rgbOf(L.ground);
  const n = Math.min(clamp(Math.round(L.o.pieces), 1, 12), D.R);
  const sum = D.rows.map((_, r) => { let q = 0; for (let c = 0; c < D.C; c++) q += D.get(r, c) ?? 0; return q / D.C; });
  const list = sum.map((v, r) => ({ v, r })).sort((a, b) => b.v - a.v).slice(0, n).sort((a, b) => a.v - b.v);
  const hi = Math.max(...list.map((q) => q.v), 1e-6);
  const N = cols.length;
  const pick = (t) => { const q = (((t % 1) + 1) % 1) * N; const i = Math.floor(q); const f = ease(q - i); return [0, 1, 2].map((e) => mix(cols[i % N][e], cols[(i + 1) % N][e], f)); };
  // largura de cada um pelo valor, lado a lado, com a da frente cobrindo a de trás
  const w0 = list.map((q) => 0.45 + 0.75 * (q.v / hi) ** 1.4);
  const all = w0.reduce((a, b) => a + b, 0);
  const W = P.w * 0.94;
  let x = P.x + P.w * 0.1;
  const T = L.t == null ? 0 : L.t;
  const boxes = list.map((q, i) => { const w = (W / all) * w0[i] * 1.06; const o = { ...q, w, cx: x + w / 2, top: P.y + P.h * (0.84 - 0.44 * (q.v / hi) * L.o.tall * (0.62 + 0.38 * (i / Math.max(1, n - 1)))) }; x += w * 0.93; return o; });
  const flat = 0.2;
  const fill = (d, w, h) => {
    const s = P.w / w;
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const j = (y * w + xx) * 4; const [X, Y] = [P.x + (xx + 0.5) * s, P.y + (y + 0.5) * s];
      let c = bg;
      for (let i = boxes.length - 1; i >= 0; i--) {
        const b = boxes[i]; const u = (X - b.cx) / b.w; if (Math.abs(u) > 0.5) continue;
        const q = (Y - b.top) / b.w; const up = flat * 2 * Math.abs(u) ; const mid = flat * 2 - up;
        if (q < up) continue;
        const face = q < mid ? 0 : u < 0 ? 1 : 2;
        const [p, z] = face === 0 ? [u + q * 0.9, q * 1.6 - u] : [Math.abs(u) * 2, (q - mid) * 1.1];
        const seed = b.r * 3 + face;
        const wx = p * 1.2 + 0.7 * lump(p * 1.6 + 3 + 0.4 * Math.sin(T * TAU), z * 1.6 + seed, seed) * L.o.bend;
        let t = 0.62 * lump(wx * 1.3 + seed, z * 1.5 + 2, seed + 4) + 0.5 * lump(wx * 2.6, z * 2.4 + seed, seed + 8) + 0.3 * face + 0.25 * b.v - 0.12;
        t += (luck(j, 5) - 0.5) * 0.16 * L.o.sheer;
        c = pick(t);
        const shine = face === 0 ? ease(clamp(1.35 - Math.hypot((p - 0.18) * 1.3, (z - 0.5) * 1.5) * 2.3, 0, 1)) : 0;
        const dark = face === 0 ? 0 : ease(clamp((lump(p * 1.5 + seed * 1.7, z * 1.5 + 5, seed + 12) - 0.3) * 3.4 + (z - 0.4) * 0.5, 0, 1)) * (0.8 + 0.4 * (luck(j, 6) - 0.5) * L.o.sheer);
        c = c.map((v) => mix(mix(v, 250, shine * 0.95), v * 0.03, clamp(dark, 0, 1)));
        break;
      }
      const g = (luck(j, 9) - 0.5) * 12 * L.o.sheer * (c === bg ? 0 : 1);
      for (let e = 0; e < 3; e++) d[j + e] = clamp(c[e] + g, 0, 255);
      d[j + 3] = 255;
    }
  };
  L.push({ k: 'field', x: P.x, y: P.y, w: P.w, h: P.h, px: 1000, fill, ramp: L.colors });
  const ink = onLight(L) ? '#101010' : hex(L, 0);
  const s = P.h * 0.05 * L.o.zoom;
  if (L.o.axis === false) return;
  boxes.forEach((b) => { const t = tell(L, D, b.r, D.C - 1); k.text(b.cx - b.w * 0.48, b.top - s * 1.25, k.fit(D.rows[b.r] || '', b.w * 0.9, s * 0.8), { s: s * 0.8, al: 'l', b: 'm', c: ink, ...t }); k.text(b.cx - b.w * 0.48, b.top - s * 0.2, L.fmt(D.raw[b.r]?.[D.C - 1] ?? 0), { s: s * 1.1, al: 'l', b: 'm', c: ink, w: 700, ...t }); });
}

// ---- placas de luz empilhadas: cada linha é uma caixa; altura, giro e recuo saem do valor ---------------------------------------------
export function glowslabs(L) {
  const S = page(L, { most: 12 });
  if (!S) return;
  const { D, P, k } = S;
  const cols = (L.colors || ['#ffffff']).map(rgbOf);
  const bg = rgbOf(L.ground);
  const n = Math.min(clamp(Math.round(L.o.pieces), 1, 8), D.R);
  const N = cols.length;
  const pick = (t) => { const q = (((t % 1) + 1) % 1) * N; const i = Math.floor(q); const f = ease(q - i); return [0, 1, 2].map((e) => mix(cols[i % N][e], cols[(i + 1) % N][e], f)); };
  const mean = (r) => { let q = 0; for (let c = 0; c < D.C; c++) q += D.get(r, c) ?? 0; return q / D.C; };
  const T = L.t == null ? 0 : L.t;
  const lean = 0.46;
  const s = Math.min(P.w * 0.36, P.h * 0.4) * L.o.zoom;
  const [cx, cy] = [P.x + P.w * 0.48, P.y + P.h * 0.72];
  // de baixo pra cima: a de cima é mais larga e mais fina, girada
  let z = 0;
  const box = [];
  for (let i = 0; i < n; i++) {
    const v = mean(i);
    const h = (i % 2 ? 0.1 : 0.55) * (0.65 + 0.7 * v) * L.o.tall;
    const a = Math.PI / 4 + (i % 2 ? -0.42 * (0.7 + 0.5 * v) : 0) * L.o.bend + 0.06 * Math.sin(T * TAU + i);
    const r = (i % 2 ? 1.16 : 0.92) * (0.85 + 0.3 * v);
    box.push({ i, v, a, z0: z, z1: z + h, rx: r, ry: r * (i % 2 ? 0.66 : 0.8), ox: i % 2 ? -0.16 * L.o.bend : 0, up: h });
    z += h + (i % 2 ? 0.16 : 0.03) * L.o.gap;
  }
  const mid = z * 0.5;
  const iso = (x, y, h) => [cx + x * s, cy + y * s * lean - (h - mid * 0.6) * s * 0.9];
  const face = [];
  for (const b of box) {
    const at = (x, y, h) => { const [c, q] = [Math.cos(b.a), Math.sin(b.a)]; return iso(b.ox + x * b.rx * c - y * b.ry * q, x * b.rx * q + y * b.ry * c, h); };
    const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * 0.72, y * 0.72]);
    for (let e = 0; e < 4; e++) { const [p, q] = [c4[e], c4[(e + 1) % 4]]; const [A, B] = [at(...p, b.z0), at(...q, b.z0)]; if (B[0] >= A[0]) continue; face.push({ b, kind: 1 + (e % 2), o: at(...p, b.z1), u: at(...q, b.z1), v: at(...p, b.z0) }); }
    face.push({ b, kind: 0, o: at(...c4[0], b.z1), u: at(...c4[1], b.z1), v: at(...c4[3], b.z1) });
  }
  const pre = face.map((f) => { const [ux, uy, vx, vy] = [f.u[0] - f.o[0], f.u[1] - f.o[1], f.v[0] - f.o[0], f.v[1] - f.o[1]]; return { ...f, ux, uy, vx, vy, det: ux * vy - uy * vx }; });
  const fill = (d, w, h) => {
    const q = P.w / w;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4; const [X, Y] = [P.x + (x + 0.5) * q, P.y + (y + 0.5) * q];
      let c = bg;
      for (let i = pre.length - 1; i >= 0; i--) {
        const f = pre[i]; const [dx, dy] = [X - f.o[0], Y - f.o[1]];
        const a = (dx * f.vy - dy * f.vx) / f.det; const b = (f.ux * dy - f.uy * dx) / f.det;
        if (a < 0 || a > 1 || b < 0 || b > 1) continue;
        const seed = f.b.i * 5 + f.kind;
        // o degradê anda em degraus finos, só numa direção
        const st = clamp(Math.round(L.o.levels), 2, 200);
        const [p, z2] = [Math.floor(a * st) / st, b];
        let t = 0.5 * lump(p * 1.5 + seed + 0.3 * Math.sin(T * TAU), z2 * 1.2 + 3, seed) + 0.55 * lump(p * 2.6 + z2 * 1.4, z2 * 1.8 + seed, seed + 6) + (luck(j, 3) - 0.5) * 0.08 * L.o.sheer;
        t = f.b.i % 2 ? t * 1.15 : t * (f.kind ? 0.12 : 0.7);
        c = pick(t);
        const pale = f.kind === 0 || f.b.i % 2 ? ease(clamp(lump(p * 2.2 + seed, z2 * 1.4 + 1, seed + 9) * 2.6 - 1.25, 0, 1)) * 0.85 : 0;
        const dim = f.kind === 2 ? 0.78 : f.kind === 1 ? 0.96 : 1;
        c = c.map((v) => mix(v, 226, pale) * dim * (1 + (luck(j, 4) - 0.5) * 0.16 * L.o.sheer));
        break;
      }
      for (let e = 0; e < 3; e++) d[j + e] = clamp(c[e], 0, 255);
      d[j + 3] = 255;
    }
  };
  L.push({ k: 'field', x: P.x, y: P.y, w: P.w, h: P.h, px: 1000, fill, ramp: L.colors });
  if (L.o.axis === false) return;
  const ink = onLight(L) ? '#101010' : hex(L, 0);
  const f = P.h * 0.036;
  box.forEach((b) => { const [, y] = iso(0, 0, (b.z0 + b.z1) / 2); const t = tell(L, D, b.i, D.C - 1); k.text(P.x + P.w * 0.03, y, k.fit(`${D.rows[b.i] || ''}  ${L.fmt(D.raw[b.i]?.[D.C - 1] ?? 0)}`, P.w * 0.2, f), { s: f, al: 'l', b: 'm', c: ink, w: 600, ...t }); });
}
