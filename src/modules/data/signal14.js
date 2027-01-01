// Cartazes de dado, sétima parte: laboratório, fios, ondas, mesa de controle e malha de ruas.
// Tudo sai da tabela; o que é régua fica na régua, o que é orgânico varia de verdade.
import { rowOf } from './signal11.js';
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck, wave } from './signal.js';
import { hex, tint, ease, lump } from './signal7.js';
import { page } from './signal8.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const bezier = (a, b, c, d, n = 24) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; const q = 1 - t; o.push([q * q * q * a[0] + 3 * q * q * t * b[0] + 3 * q * t * t * c[0] + t * t * t * d[0], q * q * q * a[1] + 3 * q * q * t * b[1] + 3 * q * t * t * c[1] + t * t * t * d[1]]); } return o; };
const pen = (L, w0 = 1) => {
  const w = L.u * L.o.weight * w0;
  return {
    line: (p, c, z = 1, more) => L.push({ k: 'line', p, c, w: z * w, ...more }),
    dot: (x, y, r, c, more) => L.push({ k: 'dot', x, y, r, c, solid: true, ...more }),
    rect: (x, y, ww, h, c, more) => L.push({ k: 'rect', x, y, w: ww, h, c, solid: true, ...more }),
    w,
  };
};

// ---- eletroforese: cada linha é uma raia; o valor vira faixa acesa em cima de uma mancha -----------------------------------------------
export function gelblots(L) {
  const S = page(L, { most: 30 });
  if (!S) return;
  const { D, P, k } = S;
  const n = D.R;
  const [x0, w, y0, h] = [P.x + P.w * 0.045, P.w * 0.86, P.y + P.h * 0.05, P.h * 0.86];
  const cols = (L.colors || ['#ffffff']).map(rgbOf);
  const bg = rgbOf(typeof L.ground === 'string' ? L.ground : '#000000');
  const pitch = w / n;
  const lw = pitch * clamp(0.74 * L.o.thick, 0.1, 1);
  const B = clamp(Math.round(L.o.levels), 1, 6);
  const lanes = D.rows.map((_, r) => {
    const vs = Array.from({ length: D.C }, (_, c) => D.get(r, c) ?? 0);
    const mean = vs.reduce((a, b) => a + b, 0) / vs.length;
    const at = 0.8 - 0.62 * mean + 0.1 * (luck(r, 2) - 0.5) + wave(L, r / n) * 0.012;
    // cada valor da linha é uma faixa; quanto maior, mais alta e mais acesa
    const bands = vs.flatMap((v, c) => Array.from({ length: B }, (_, b) => ({ c, y: clamp(at + (0.5 - v) * 0.5 + (luck(r * 31 + c, 5 + b) - 0.5) * 0.5 * L.o.bend, 0.02, 0.98), s: (0.35 + 0.9 * v) * (0.5 + 0.7 * luck(c + r * 9, 7 + b)), z: 0.0022 + 0.0045 * luck(c, r + b) })));
    const t = n > 1 ? r / (n - 1) : 0;
    const q = t * (cols.length - 1);
    const i = Math.min(cols.length - 1, Math.floor(q));
    return { at, bands, c: cols[i].map((v, e) => mix(v, cols[Math.min(cols.length - 1, i + 1)][e], ease(clamp((q - i) * 2.4 - 0.7, 0, 1)))), wide: 0.14 + 0.12 * luck(r, 4) };
  });
  const fill = (d, W, H) => {
    for (let x = 0; x < W; x++) {
      const u = (x / W) * n;
      const r = Math.min(n - 1, Math.floor(u));
      const l = lanes[r];
      const e = Math.abs(u - r - 0.5) * pitch;
      const inside = ease(clamp((lw / 2 - e) / (pitch * 0.035) + 0.5, 0, 1));
      const halo = Math.exp(-Math.max(0, e - lw / 2) / (pitch * 0.1)) * 0.16;
      for (let y = 0; y < H; y++) {
        const v = y / H; const j = (y * W + x) * 4;
        const o = (v - l.at) / l.wide;
        let a = 0.86 * Math.exp(-o * o * 1.3) + 0.26 * Math.exp(-(((v - l.at - 0.12) / 0.34) ** 2));
        a *= 0.82 + 0.4 * lump(u * 9, v * 26, r) * L.o.sheer;
        a += (luck(j, 3) - 0.5) * 0.045 * L.o.sheer;
        let hot = 0;
        for (const b of l.bands) { const q = Math.abs(v - b.y); if (q > 0.035) continue; hot += b.s * (Math.exp(-((q / b.z) ** 2)) * 0.85 + 0.2 * Math.exp(-q / (b.z * 2.4))); }
        const cut = v < 0.015 || v > 0.985 ? 0 : 1;
        a = (a + hot * 0.75) * (inside + halo) * cut * L.o.tall;
        const white = clamp((a - 0.82) * 0.95, 0, 0.92);
        for (let q = 0; q < 3; q++) d[j + q] = clamp(mix(bg[q] + l.c[q] * a * 1.18, 255, white), 0, 255);
        d[j + 3] = 255;
      }
    }
  };
  L.push({ k: 'field', x: x0, y: y0, w, h, px: 900, fill, ramp: L.colors });
  lanes.forEach((l, r) => L.push({ k: 'rect', x: x0 + r * pitch, y: y0, w: pitch, h, c: L.colors[0], see: 0, ...tell(L, D, r, D.C - 1) }));
  const { line } = pen(L);
  const soft = tint(hex(L, 0), '#808080', 0.6);
  for (let i = 0; i <= 80; i++) line([[P.x + P.w * 0.95, y0 + (h * i) / 80], [P.x + P.w * (i % 10 ? 0.958 : 0.968), y0 + (h * i) / 80]], soft, 0.6, { see: 0.55, flat: true });
  if (L.o.axis === false) return;
  const s = P.h * 0.02 * L.o.zoom;
  D.rows.forEach((t, r) => k.text(x0 + (r + 0.5) * pitch, y0 + h + s * 1.6, k.fit(t, pitch * 0.94, s), { s, al: 'c', b: 'm', c: soft, ...tell(L, D, r, D.C - 1) }));
  for (let i = 0; i <= 4; i++) k.text(P.x + P.w * 0.975, y0 + (h * i) / 4, L.fmt(D.hi - ((D.hi - D.lo) * i) / 4), { s: s * 0.85, al: 'l', b: 'm', c: soft });
}

// ---- raiz: a copa de bolinhas desce por quatro hastes, passa por uma régua e abre em fios -----------------------------------------------
export function rootflow(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, dot, rect } = pen(L, 0.8);
  const n = clamp(Math.round(L.o.pieces), 1, Math.min(12, D.R));
  const C = (i) => hex(L, i);
  const pale = tint(C(0), '#d8d8d8', 0.88);
  const X = (t) => P.x + P.w * t; const Y = (t) => P.y + P.h * t;
  const node = (i) => 0.5 + (n > 1 ? (i / (n - 1) - 0.5) * 0.47 : 0);
  const each = clamp(Math.round(L.o.rills), 3, 60);
  for (let i = 0; i < n; i++) {
    const c = C(i); const a = node(i);
    line([[X(a), Y(0.24)], [X(a), Y(0.56)]], c, 1, { see: 0.9, ...tell(L, D, i, D.C - 1) });
    for (let q = 0; q < each; q++) {
      const t = each > 1 ? q / (each - 1) : 0.5; const col = Math.round(t * (D.C - 1)); const v = D.get(i, col) ?? 0;
      const ex = a + (t - 0.5) * 0.44 * L.o.bend + 0.02 * (luck(q, i) - 0.5); const ey = 0.165 - 0.13 * v * L.o.tall - 0.03 * (1 - Math.abs(t - 0.5) * 2) + wave(L, t) * 0.004;
      line(bezier([X(a), Y(0.275)], [X(a), Y(0.2)], [X(ex), Y(0.235)], [X(ex), Y(ey)], 26), c, 1, { see: 0.8, ...tell(L, D, i, col) });
      dot(X(ex), Y(ey), P.w * (0.0035 + 0.003 * v), tint(c, '#ffffff', 0.15 * luck(q, 3)), tell(L, D, i, col));
    }
    dot(X(a), Y(0.565), P.w * 0.011, c, tell(L, D, i, D.C - 1));
  }
  // copa: uma bolinha por valor da tabela inteira, sem encostar
  const placed = [];
  const most = clamp(Math.round(L.o.levels), 0, 400);
  for (let i = 0; i < most * 5 && placed.length < most; i++) {
    const [r, c] = [Math.floor(luck(i, 11) * D.R), Math.floor(luck(i, 12) * D.C)];
    const v = D.get(r, c) ?? 0; const rad = P.w * (0.0045 + 0.0135 * v ** 1.6) * L.o.zoom;
    const [x, y] = [X(0.03 + 0.94 * luck(i, 13)), Y(0.003 + 0.15 * luck(i, 14) * (1 - 0.35 * Math.abs(luck(i, 13) - 0.5)))];
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + rad + P.w * 0.002)) continue;
    placed.push([x, y, rad]);
    const pick = luck(i, 15);
    dot(x, y, rad, pick < 0.42 ? pale : pick < 0.72 ? C(1) : C(Math.floor(luck(i, 16) * L.colors.length)), tell(L, D, r, c));
  }
  // régua de tracinhos e fileira de blocos
  for (let i = 0; i < 90; i++) { const t = i / 89; const v = D.at(luck(i, 4), t, true) ?? 0; rect(X(0.15 + 0.7 * t), Y(0.588), P.w * (0.0015 + 0.004 * v), P.h * 0.004, t > 0.5 && t < 0.72 ? C(2) : tint(pale, '#6a6a5a', 0.5 * (1 - v)), { see: 0.4 + 0.6 * v }); }
  const m = Math.min(24, D.C + 6); const gap = 0.004; const bw = 0.53 / m; const strands = clamp(Math.round(L.o.strands), 1, 40);
  for (let i = 0; i < m; i++) {
    const t = m > 1 ? i / (m - 1) : 0; const col = Math.round(t * (D.C - 1)); const bx = 0.235 + i * bw;
    const v = D.get(i % D.R, col) ?? 0; const c = C(Math.floor(t * n * 0.999)); const ww = (bw - gap) * (0.55 + 0.45 * v);
    rect(X(bx), Y(0.614), P.w * ww, P.h * 0.012, c, tell(L, D, i % D.R, col));
    // fio: desce reto, depois cada um escolhe o lado pelo valor
    for (let q = 0; q < strands; q++) {
      const u = (q + 0.5) / strands; const r = q % D.R; const f = D.get(r, col) ?? 0; const ax = bx + ww * u;
      const side = luck(q + i * 7, 21) < 0.5 + 0.32 * (0.5 - t) ? -1 : 1;
      const ex = 0.5 + (t - 0.5) * 0.5 * (side > 0 === t > 0.5 ? 1.9 : -1.2) + (f - 0.5) * 0.55 * L.o.bend + 0.12 * (luck(q, i + 40) - 0.5);
      const sweep = tint(tint(C(3), '#7858b8', 0.75), tint(C(1), '#88d890', 0.72), clamp(t * 1.35 - 0.1 + (luck(q, i + 9) - 0.5) * 0.4, 0, 1));
      line(bezier([X(ax), Y(0.626)], [X(ax + (t - 0.5) * 0.02), Y(0.82)], [X(mix(ax, ex, 0.35)), Y(0.88)], [X(ex), Y(1.01)], 26), sweep, 1.7, { see: 0.7, ...tell(L, D, r, col) });
    }
  }
  if (L.o.axis === false) return;
  const s = P.h * 0.013;
  for (let i = 0; i < n; i++) k.text(X(node(i)), Y(0.545), k.fit(D.rows[i], P.w * 0.15, s), { s, al: 'c', b: 'm', c: C(i), ...tell(L, D, i, D.C - 1) });
}

// ---- leque de leitura: cada linha abre um leque até a coluna de marcas; à direita, os valores escritos em tracinho ------------------------
export function codefan(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, rect } = pen(L, 0.8);
  const X = (t) => P.x + P.w * t; const Y = (t) => P.y + P.h * t;
  const n = Math.min(16, D.R); const N = clamp(Math.round(L.o.rills), 8, 200);
  const [ax, bx] = [0.115, 0.435];
  const src = (i) => 0.5 + (n > 1 ? (i / (n - 1) - 0.5) * 0.37 : 0);
  for (let i = 0; i < n; i++) {
    const c = hex(L, i);
    for (let q = 0; q < N; q++) {
      const t = (q + 0.5) / N; const col = Math.min(D.C - 1, Math.floor(t * D.C)); const v = D.at(luck(i, 1) * 0.001 + i / D.R, t, true) ?? 0;
      const near = Math.exp(-(((t - src(i)) / (0.13 + 0.2 * v)) ** 2)); if (luck(q * 3 + i, 5) > 0.25 + near) continue;
      const y1 = Y(0.06 + 0.88 * t + 0.004 * wave(L, t)); const y0 = Y(src(i));
      line(bezier([X(ax), y0], [X(ax + 0.09 * L.o.bend), y0 + (y1 - y0) * 0.02], [X(bx - 0.17 * L.o.bend), y1], [X(bx), y1], 22), tint(c, '#ffffff', 0.12 * v), 3.4 * (0.5 + v), { see: 0.1 + 0.3 * near, ...tell(L, D, i, col) });
    }
    for (let q = 0; q < 7; q++) line([[X(ax - 0.012), Y(src(i))], [X(ax + 0.05), Y(src(i) + (q / 6 - 0.5) * 0.034)]], c, 2.6, { see: 0.75, ...tell(L, D, i, D.C - 1) });
  }
  for (let q = 0; q < N * 1.6; q++) { const t = q / (N * 1.6); const v = D.at(luck(q, 2), t, true) ?? 0; rect(X(bx - 0.002), Y(0.06 + 0.88 * t), P.w * 0.0085, (P.h * 0.8) / (N * 1.6), luck(q, 9) < 0.16 ? '#e8dcc8' : hex(L, Math.floor(luck(q, 8) * L.colors.length)), { see: 0.65 + 0.35 * v }); }
  // cada valor da linha escreve um tracinho do tamanho dele; duas partes quando o nome cabe
  const M = clamp(Math.round(L.o.levels), 4, 120); const hh = (P.h * 0.88) / M;
  for (let q = 0; q < M; q++) {
    const r = q % D.R; const base = hex(L, 0); let x = 0.45; const y = Y(0.06) + (q + 0.5) * hh; if (luck(q, 31) < 0.12) continue;
    const len = 4 + Math.floor((D.get(r, q % D.C) ?? 0.5) * 24 * L.o.zoom);
    for (let i = 0; i < len; i++) { const v = D.get(r, (i + q) % D.C) ?? 0; const ww = 0.0028 + 0.0085 * v; if (luck(i + q * 17, 33) > 0.14) rect(X(x), y - hh * 0.3, P.w * ww, hh * (0.42 + 0.22 * luck(i, q)), tint(tint(base, '#e8c8b0', 0.55 * luck(i, q + 3)), hex(L, 1), luck(i + q, 6) < 0.1 ? 0.8 : 0), { see: 0.4 + 0.55 * v, ...tell(L, D, r, (i + q) % D.C) }); x += ww + 0.0022; if (x > 0.96) break; }
  }
  if (L.o.axis === false) return;
  const s = P.h * 0.018;
  for (let i = 0; i < n; i++) k.text(X(ax - 0.02), Y(src(i)), k.fit(D.rows[i], P.w * 0.09, s), { s, al: 'r', b: 'm', c: hex(L, i), ...tell(L, D, i, D.C - 1) });
}

// ---- fases: um maço de ondas defasadas pela tabela, com cruzetas e régua numerada ------------------------------------------------------
export function phasewave(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { line } = pen(L, 0.9);
  const w = L.u * L.o.weight;
  const light = tint(hex(L, 0), '#ffffff', 0.82);
  const [y0, y1] = [P.y + P.h * 0.02, P.y + P.h * 0.88];
  const N = clamp(Math.round(L.o.rills), 4, 160); const mid = (y0 + y1) / 2 - P.h * 0.02; const amp = (y1 - y0) * 0.37 * L.o.tall;
  const turn = 1.02 * L.o.bend;
  const row = rowOf(L, D, D.R >= D.C);
  for (let i = 0; i < N; i++) {
    const t = i / N; const who = Math.min(row.n - 1, Math.floor(t * row.n)); const size = 0.12 + 0.88 * row.q[who]; // a altura da onda é o valor 
    const late = t > 0.72; const shift = t * 0.52 + (late ? 0.07 : 0);
    const pts = []; for (let q = 0; q <= 90; q++) { const u = q / 90; const a = TAU * (u * turn - shift + 0.27 + (L.t == null ? 0 : L.t)); const s = Math.sin(a); pts.push([P.x + P.w * u, mid - amp * (Math.sign(s) * Math.abs(s) ** 0.86) * size]); }
    const c = late ? tint(hex(L, 0), '#000000', 0.12) : i % 3 === 0 ? hex(L, 2) : i % 3 === 1 ? tint(hex(L, 1), '#ffffff', 0.12) : tint(hex(L, 0), hex(L, 1), 0.35);
    line(pts, c, late ? 3.6 : 2.9, { see: late ? 0.62 : 0.82, tip: row.tip(who) });
    if (!late && i % 5 === 0) line(pts, tint(c, '#ffffff', 0.6), 1.5, { see: 0.8 });
  }
  const ln = (p, z = 1.6, see = 1) => L.push({ k: 'line', p, c: light, w: z * w, see, flat: true });
  ln([[P.x, y0], [P.x + P.w, y0]], 3.4); ln([[P.x, y1], [P.x + P.w, y1]], 3.4);
  const z = P.h * 0.022;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const [x, y] = [P.x + P.w * (0.165 + i * 0.235), y0 + (y1 - y0) * (0.07 + j * 0.405)]; ln([[x - z, y], [x + z, y]], 1.6, 0.9); ln([[x, y - z], [x, y + z]], 1.6, 0.9); }
  for (let i = 0; i < 64; i++) { const y = y0 + ((y1 - y0) * (i + 0.5)) / 64; ln([[P.x + P.w * 0.093, y], [P.x + P.w * 0.107, y]], 1.5, 0.85); }
  ln([[P.x + P.w * 0.1, y0], [P.x + P.w * 0.1, y1]], 0.7, 0.6);
  const s = P.h * 0.05 * L.o.zoom; const m = Math.min(11, D.C);
  for (let i = 0; i <= (m - 1) * 5; i++) { const x = P.x + P.w * (0.025 + (0.95 * i) / ((m - 1) * 5 || 1)); ln([[x, y1 + P.h * 0.022], [x, y1 + P.h * (i % 5 ? 0.04 : 0.058)]], i % 5 ? 1.1 : 2, i % 5 ? 0.6 : 1); }
  if (L.o.axis === false) return;
  for (let i = 0; i < m; i++) { const c = Math.round((i / Math.max(1, m - 1)) * (D.C - 1)); k.text(P.x + P.w * (0.025 + (0.95 * i) / Math.max(1, m - 1)), P.y + P.h * 0.965, k.fit(String(D.cols[c]), (P.w / m) * 0.9, s), { s, al: i === 0 ? 'l' : i === m - 1 ? 'r' : 'c', b: 'm', c: light, w: 600, ...tell(L, D, 0, c) }); }
}

// ---- onda na fuga: duas linhas da tabela correm pro ponto de fuga e perdem altura no caminho ---------------------------------------------
export function horizonwave(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const w = L.u * L.o.weight * 1.75;
  const [red, gold, blue] = [0, 1, 2].map((i) => hex(L, i));
  const chalk = tint(gold, '#e8e4e0', 0.92);
  const [vx, vy] = [P.x + P.w * 0.955, P.y + P.h * 0.575];
  const ln = (p, c, z, see = 1, more) => L.push({ k: 'line', p, c, w: z * w, see, ...more });
  // retas que saem do ponto de fuga, mais grossas perto da borda
  const rays = clamp(Math.round(L.o.levels), 0, 60);
  for (let i = 0; i < rays; i++) { const a = (i / Math.max(1, rays - 1)) * 1.5 - 0.75 + 0.03 * (luck(i, 2) - 0.5); const e = [vx - Math.cos(a * 1.75) * P.w * 1.5, vy + Math.sin(a * 1.75) * P.w * 1.5]; const far = 1.4 + 2.2 * luck(i, 3); for (let q = 0; q < 5; q++) { const [m0, m1] = [q / 5, (q + 1) / 5]; const cut = (t) => [mix(vx, e[0], t), mix(vy, e[1], t)]; ln([cut(m0), cut(m1)], chalk, (0.5 + m1) * far * 0.9, 0.5 + 0.4 * luck(i, 4), { flat: true }); } }
  ln([[P.x, vy], [vx, vy]], chalk, 3.2, 0.9, { flat: true });
  const path = (r, cyc, ph, top) => { const o = []; for (let q = 0; q <= 220; q++) { const u = q / 220; const v = D.at(r / Math.max(1, D.R), u, true) ?? 0.5; const f = (1 - u) ** 0.92; const warp = 1 - (1 - u) ** 1.62; const y = Math.sin(TAU * (warp * cyc * L.o.bend + ph) + (L.t == null ? 0 : L.t * TAU)) * top * f * (0.75 + 0.5 * v) * L.o.tall; o.push([P.x + (vx - P.x) * u, vy - y * P.h, u]); } return o; };
  const A = path(0, 1.7, -0.03, 0.5); const B = path(1, 1.1, 0.2, 0.34);
  const ribs = clamp(Math.round(L.o.rills), 0, 200);
  for (let i = 1; i < ribs; i++) { const u = 1 - (1 - i / ribs) ** 1.25; const p = A[Math.round(u * 220)]; ln([[p[0], vy], [p[0], p[1]]], tint(red, '#ffffff', 0.12), 1.8 * (1.1 - u), 0.8, { flat: true, ...tell(L, D, 0, D.near(0, Math.min(u, 0.999))[1]) }); }
  const strip = (Q, c, z, core) => { for (let i = 0; i < 220; i += 4) { const u = i / 220; const f = 0.25 + 0.75 * (1 - u); ln(Q.slice(i, i + 5).map((p) => [p[0], p[1]]), c, z * f, 1, tell(L, D, core ? 1 % D.R : 0, D.near(0, Math.min(u, 0.999))[1])); if (core) ln(Q.slice(i, i + 5).map((p) => [p[0], p[1]]), tint(c, '#ffffff', 0.45), z * f * 0.4, 0.75); } };
  strip(A, tint(red, '#ffffff', 0.18), 5.5); strip(B, gold, 15, true);
  // marcação no topo, setas e etiqueta
  const s = P.h * 0.026 * L.o.zoom;
  L.push({ k: 'poly', p: [[P.x + P.w * 0.105, P.y + P.h * 0.085], [P.x + P.w * 0.135, P.y + P.h * 0.085], [P.x + P.w * 0.12, P.y + P.h * 0.12]], c: red, solid: true });
  let x = P.x + P.w * 0.155; for (let c = 0; c < Math.min(4, D.C); c++) { const v = D.get(0, c) ?? 0; const ww = P.w * (0.012 + 0.04 * v); L.push({ k: 'rect', x, y: P.y + P.h * 0.088, w: ww, h: P.h * 0.024, c: blue, solid: true, ...tell(L, D, 0, c) }); x += ww + P.w * 0.012; }
  for (let i = 0; i < 4; i++) { const [q, y, z] = [P.x + P.w * (0.72 + 0.045 * i), P.y + P.h * (0.17 + 0.05 * (i % 3)), P.w * (0.02 + 0.012 * luck(i, 5))]; ln([[q, y], [q + z * 2, y - z * 0.6], [q + z * 1.7, y + z * 0.7], [q, y]], i % 2 ? chalk : tint(gold, '#807868', 0.6), 1.5, 0.75); }
  L.push({ k: 'rect', x: P.x + P.w * 0.955, y: P.y, w: 5 * w, h: P.h, c: chalk, solid: true });
  L.push({ k: 'poly', p: [[vx, vy], [vx + P.w * 0.04, vy - P.h * 0.022], [vx + P.w * 0.04, vy + P.h * 0.022]], c: gold, solid: true });
  if (L.o.axis === false) return;
  k.text(x + s * 0.5, P.y + P.h * 0.1, k.fit(D.rows[0], P.w * 0.22, s), { s, al: 'l', b: 'm', c: chalk, w: 700, ...tell(L, D, 0, D.C - 1) });
  const [bx, by, bw, bh] = [P.x + P.w * 0.08, P.y + P.h * 0.9, P.w * 0.18, P.h * 0.07];
  L.push({ k: 'rect', x: bx, y: by, w: bw, h: bh, c: typeof L.ground === 'string' ? L.ground : '#000000', solid: true });
  ln([[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh], [bx, by]], chalk, 2.2, 1, { flat: true });
  k.text(bx + bw / 2, by + bh / 2, k.fit(`${D.rows[1 % D.R]} ${L.fmt(D.raw[1 % D.R]?.[D.C - 1] ?? 0)}`, bw * 0.88, s * 1.1), { s: s * 1.1, al: 'c', b: 'm', c: chalk, w: 700, ...tell(L, D, 1 % D.R, D.C - 1) });
}

// ---- malha de ruas: cada linha é um recorte do mesmo traçado, lido de um jeito diferente -------------------------------------------------
export function sitegrid(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, dot, rect } = pen(L, 0.7);
  const cols = clamp(Math.round(L.o.pieces), 1, 8); const total = clamp(Math.round(L.o.levels), 1, 40); const rows = Math.ceil(total / cols);
  const head = L.o.axis === false ? 0.02 : 0.14;
  const G = P.w * 0.014 * L.o.gap; const cw = (P.w * 0.95 - G * (cols - 1)) / cols; const ch = Math.min((P.h * (0.93 - head) - G * (rows - 1)) / rows, cw * 0.77);
  const [ox, oy] = [P.x + P.w * 0.025, P.y + P.h * head];
  const C = (i) => hex(L, i);
  const dim = tint(C(1), typeof L.ground === 'string' ? L.ground : '#000000', 0.55);
  for (let i = 0; i < total; i++) {
    const r = i % D.R; const x = ox + (i % cols) * (cw + G); const y = oy + Math.floor(i / cols) * (ch + G); const T = tell(L, D, r, D.C - 1);
    const mh = ch * 0.72; const kind = i % 15;
    rect(x, y, cw, ch, tint(typeof L.ground === 'string' ? L.ground : '#000000', C(1), 0.07), T);
    line([[x, y], [x + cw, y], [x + cw, y + ch], [x, y + ch], [x, y]], dim, 1, { see: 0.7, flat: true });
    const [cx, cy] = [x + cw * 0.5, y + mh * 0.5];
    const inside = (p) => p[0] >= x + 1 && p[0] <= x + cw - 1 && p[1] >= y + 1 && p[1] <= y + mh;
    const clip = (pts, c, z, see) => { let run = []; const put = () => { if (run.length > 1) line(run, c, z, { see, ...T }); run = []; }; for (const p of pts) inside(p) ? run.push(p) : put(); put(); };
    const mean = Array.from({ length: D.C }, (_, c) => D.get(r, c) ?? 0);
    const arms = 12; const seed = i * 13;
    const hue = (t, a) => kind === 0 || kind === 2 || kind === 7 || kind === 8 || kind === 10 ? tint(C(1), dim, 0.35 + 0.4 * luck(a, seed)) : kind === 9 ? (t < 0.33 ? C(3) : t < 0.66 ? C(0) : C(1)) : kind === 5 || kind === 6 ? (luck(a, seed + 1) < 0.35 ? C(3) : luck(a, seed + 2) < 0.4 ? C(2) : tint(C(1), C(0), 0.3)) : tint(C(1), dim, 0.5);
    const see = kind === 12 || kind === 13 ? 0.85 : 0.8;
    // avenidas que saem do centro e ruas em volta, tortas de leve
    if (kind !== 11) {
      for (let a = 0; a < arms; a++) { const an = (a / arms) * TAU + 0.12 * (luck(a, seed + 3) - 0.5); const v = mean[a % D.C]; const pts = []; for (let q = 0; q <= 60; q++) { const e = (q / 60) * cw * 0.7; pts.push([cx + Math.cos(an + 0.05 * v * Math.sin(q / 9)) * e, cy + Math.sin(an + 0.05 * v * Math.sin(q / 9)) * e]); } const z = 1.2 + 2 * v; for (let q = 0; q < 3; q++) clip(pts.slice(q * 20, q * 20 + 21), hue(q / 3, a), z, see); }
      const R = clamp(Math.round(L.o.rills / 8), 2, 40);
      for (let q = 1; q <= R; q++) { const e = (q / R) * cw * 0.6; const parts = 5 + q; for (let a = 0; a < parts; a++) { if (luck(a + q * 11, seed + 4) < 0.28) continue; const [a0, a1] = [(a / parts) * TAU, ((a + 0.92) / parts) * TAU]; const j = 1 + 0.12 * (luck(a, q + seed) - 0.5); clip([0, 0.33, 0.66, 1].map((t) => [cx + Math.cos(mix(a0, a1, t)) * e * j, cy + Math.sin(mix(a0, a1, t)) * e * j]), hue(q / R, a + q * 3), 0.9, see * 0.85); } }
      for (let q = 0; q < L.o.rills; q++) { const [a, b] = [x + cw * luck(q, seed + 5), y + mh * luck(q, seed + 6)]; const an = Math.atan2(b - cy, a - cx) + (luck(q, 7) < 0.5 ? 0 : Math.PI / 2) + 0.25 * (luck(q, 8) - 0.5); const e = cw * (0.03 + 0.1 * luck(q, seed + 9)); clip(Array.from({ length: 7 }, (_, t) => [a + Math.cos(an) * e * (t / 3 - 1), b + Math.sin(an) * e * (t / 3 - 1)]), hue(Math.hypot(a - cx, b - cy) / (cw * 0.55), q), 0.7, see * 0.8); }
    }
    const spread = (m, f) => { for (let q = 0; q < m; q++) { const c = q % D.C; f(q, mean[c], tell(L, D, r, c)); } };
    const pickC = (q) => C(Math.floor(luck(q, seed + 12) * L.colors.length));
    if (kind === 0) spread(150, (q, v, t) => rect(x + cw * 0.98 * luck(q, seed + 1), y + mh * 0.97 * luck(q, seed + 2), cw * (0.006 + 0.012 * v), cw * 0.009, luck(q, 5) < 0.6 ? C(0) : pickC(q), t));
    if (kind === 1) { let was; spread(16, (q, v, t) => { const p = [x + cw * (0.25 + 0.7 * luck(q, seed + 1)), y + mh * (0.08 + 0.84 * luck(q, seed + 2))]; if (was) line([was, p], C(0), 1.2, { see: 0.7 }); was = p; dot(p[0], p[1], cw * (0.008 + 0.028 * v), C(0), t); }); }
    if (kind === 3) spread(420, (q, v, t) => rect(x + cw * 0.975 * luck(q, seed + 1), y + mh * 0.96 * luck(q, seed + 2), cw * 0.017 * (0.6 + 0.8 * v), cw * 0.015, pickC(q), { see: 0.9, ...t }));
    if (kind === 4 || kind === 13) { const g = kind === 4 ? 26 : 16; const st = cw / g; for (let a = 0; a < g; a++) for (let b = 0; b < Math.floor(mh / st); b++) { const n0 = lump(a * 0.22 + seed, b * 0.22, 3); if (n0 < (kind === 4 ? 0.36 : 0.3)) continue; const c = (a + b) % D.C; const m = kind === 13 && luck(a >> 1, (b >> 1) + 5) > 0.6; if (m && (a % 2 || b % 2)) continue; const z = m ? st * 1.9 : st * 0.82; rect(x + a * st, y + b * st, Math.min(z, x + cw - x - a * st), Math.min(z, y + mh - y - b * st), kind === 13 ? tint(C(3), '#000000', 0.25 * luck(a, b)) : luck(a, b + seed) < 0.5 ? C(0) : luck(a + 3, b) < 0.5 ? C(2) : C(1), { see: 0.92, ...tell(L, D, r, c) }); } }
    if (kind === 7) spread(340, (q, v, t) => { const a = TAU * luck(q, 1); const e = mh * 0.46 * luck(q, 2) ** 0.6; dot(cx + Math.cos(a) * e * 1.1, cy + Math.sin(a) * e, cw * 0.0045 * (0.6 + v), luck(q, 3) < 0.8 ? '#d8d4cc' : pickC(q), t); });
    if (kind === 8) spread(46, (q, v, t) => { const z = cw * (0.008 + 0.018 * v); rect(x + cw * 0.96 * luck(q, seed + 1), y + mh * 0.94 * luck(q, seed + 2), z, z, luck(q, 4) < 0.8 ? tint(C(1), '#50d8c8', 0.6) : C(0), t); });
    if (kind === 10) spread(70, (q, v, t) => { const a = TAU * luck(q, 1); const e = mh * 0.24 * luck(q, 2); dot(cx + Math.cos(a) * e, cy + Math.sin(a) * e, cw * 0.007 * (0.5 + v), C(0), t); });
    if (kind === 11) spread(420, (q, v, t) => { const a = TAU * luck(q, 1); const e = luck(q, 2) ** 0.5; const an = luck(q, 3) * 3.2; const [px, py] = [cx + Math.cos(a) * e * cw * 0.29, cy + Math.sin(a) * e * mh * 0.33]; const z = cw * (0.006 + 0.014 * v); line([[px, py], [px + Math.cos(an) * z, py + Math.sin(an) * z]], luck(q, 6) < 0.8 ? C(2) : C(0), 2.6, t); });
    if (kind === 14) spread(26, (q, v, t) => { const a = (q / 26) * TAU; const e = mh * (0.12 + 0.36 * v); line([[cx + Math.cos(a) * mh * 0.06, cy + Math.sin(a) * mh * 0.06], [cx + Math.cos(a) * e, cy + Math.sin(a) * e]], pickC(q), 7, { flat: true, ...t }); });
    // rodapé do quadro
    const s = ch * 0.058 * L.o.zoom;
    if (L.o.axis !== false) { k.text(x + cw * 0.03, y + ch * 0.8, k.fit(D.rows[r], cw * 0.5, s), { s, al: 'l', b: 'm', c: '#d8d8d4', w: 600, ...T }); for (let q = 0; q < Math.min(4, D.C); q++) k.text(x + cw * (0.03 + q * 0.24), y + ch * 0.92, L.fmt(D.raw[r]?.[q] ?? 0), { s: s * 0.9, al: 'l', b: 'm', c: tint('#d8d8d4', C(1), 0.5), ...tell(L, D, r, q) }); }
  }
  if (L.o.axis === false) return;
  const s = P.w * 0.045;
  k.text(ox, P.y + P.h * 0.03, k.fit(`${D.cols[0]} / ${D.cols[D.C - 1]}`, P.w * 0.5, s * 0.5), { s: s * 0.5, al: 'l', b: 'm', c: '#e8e8e4' });
  k.text(ox, P.y + P.h * 0.062, k.fit(D.rows[0], P.w * 0.6, s), { s, al: 'l', b: 'm', c: '#ffffff', w: 700, ...tell(L, D, 0, D.C - 1) });
  k.text(P.x + P.w * 0.93, P.y + P.h * 0.062, k.fit(L.fmt(D.raw[0]?.[D.C - 1] ?? 0), P.w * 0.25, s), { s, al: 'r', b: 'm', c: C(0), w: 700, ...tell(L, D, 0, D.C - 1) });
  line([[ox, P.y + P.h * 0.985], [ox + P.w * 0.7, P.y + P.h * 0.985]], C(0), 4, { flat: true });
}

// ---- painel de led: letreiro de pontos, disco e um cubo pendurado de colunas acesas pela tabela -----------------------------------------
export function ledposter(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const [blue, red, warm] = [0, 1, 2].map((i) => hex(L, i));
  const pale = tint(warm, '#f0f0e8', 0.85);
  const U = P.w / 100;
  const px = 0.58 * L.o.weight * U; const st = U * 0.86;
  const led = (x, y, c, see = 1, more) => L.push({ k: 'rect', x: x - px / 2, y: y - px / 2, w: px, h: px, c, solid: true, see, ...more });
  const X = (t) => P.x + P.w * t; const Y = (t) => P.y + P.h * t;
  // controles deslizantes: um por coluna da tabela
  const m = Math.min(8, D.C);
  for (let i = 0; i < m; i++) { const v = D.get(0, i) ?? 0; const x = X(0.045 + i * 0.062); const tl = tell(L, D, 0, i); for (let j = 0; j < 24; j++) led(x, Y(0.015) + j * st * 0.98, pale, 0.95, tl); const y = Y(0.02) + (1 - v) * st * 22; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) led(x + a * st, y + b * st, pale, 1, tl); }
  // letreiro: blocos de pontos com recorte, sorteio firme pela linha
  for (let a = 0; a < 46; a++) for (let b = 0; b < 24; b++) { const [g, h] = [Math.floor(a / 8), Math.floor(b / 6)]; const v = D.get(h % D.R, g % D.C) ?? 0; const on = g % 6 === 2 ? a % 8 < 4 : g % 6 === 4 ? b < 8 || a % 4 === 1 : lump(a * 0.19 + 3, b * 0.16, 4) > 0.44 - 0.14 * v || b < 5; if (!on) continue; const c = g % 6 === 2 && b > 7 ? [red, blue, '#38c8d0', red, pale][Math.floor(b / 3) % 5] : pale; led(X(0.515) + a * st * 0.99, Y(0.015) + b * st * 0.98, c, 1, tell(L, D, h % D.R, g % D.C)); }
  // disco visto de lado
  const [cx, cy] = [X(0.545), Y(0.435)];
  for (let a = -44; a <= 44; a++) for (let b = -14; b <= 14; b++) { const [x, y] = [a * st * 0.92, b * st * 0.92]; const an = Math.atan2(y * 3, x); const R = P.w * 0.38 * (0.92 + 0.12 * Math.sin(an * 2 + 0.6) + 0.05 * (D.at(0.5, (an + Math.PI) / TAU, true) ?? 0)); if (Math.hypot(x, y * 3.6) > R) continue; if ((a + b) % 2 && Math.hypot(x, y * 3.6) > R * 0.94) continue; led(cx + x, cy + y - x * 0.03, pale, 0.86, tell(L, D, 0, 0)); }
  // cubo: colunas em duas faces abertas, cada bloco é um cartão de pontos
  const N = clamp(Math.round(L.o.pieces), 2, 14); const H = clamp(Math.round(L.o.levels), 3, 40); const top = Y(0.49); const hh = P.h * 0.4 * L.o.tall;
  for (let f = 0; f < 3; f++) for (let i = 0; i < N; i++) for (let j = 0; j < H; j++) {
    const t = i / (N - 1 || 1); const r = (i + f * 3) % D.R; const c = Math.floor((j / H) * D.C); const v = D.get(r, c) ?? 0;
    // face esquerda, frente e direita, com a base puxada pro centro
    const q = f === 0 ? [0.12 + 0.2 * t, 0.03 + 0.07 * t] : f === 1 ? [0.36 + 0.2 * t, 0.12 - 0.01 * t] : [0.58 + 0.24 * t, 0.115 - 0.105 * t];
    const d = j / H; const keep = 0.66 + 0.42 * v - (f === 1 ? 0.12 : 0) - 0.35 * Math.max(0, d - 0.72); if (luck(i * 7 + j, f * 5 + 2) > keep) continue;
    const pull = 1 - 0.2 * d; const x = X(0.5 + (q[0] - 0.5) * pull); const y = top + P.h * q[1] * (1 - 0.7 * d) + d * hh + (wave(L, d) * hh) / 90;
    const wide = 3 + Math.floor(luck(i, j + f) * 5); const tall = f === 1 ? 2 + Math.floor(luck(j, i) * 2) : 3 + Math.floor(luck(j, i + 9) * 3);
    const u = luck(i + j * 3, f + 11); const col = u < 0.13 + 0.12 * v ? red : u < 0.2 + 0.1 * v ? tint(red, warm, 0.45) : u < 0.68 ? blue : u > (f === 2 ? 0.7 : 0.86) ? pale : tint(blue, '#000000', 0.45);
    const solid = luck(i * 3 + j, 17) < 0.42; const slope = f === 0 ? 0.32 : f === 2 ? -0.32 : 0.02; const T = tell(L, D, r, c);
    if (solid && f !== 1) { const [ww, h1] = [wide * st * 0.8, tall * st * 0.86]; L.push({ k: 'poly', p: [[x, y], [x + ww, y + ww * slope], [x + ww, y + h1 + ww * slope], [x, y + h1]], c: col, solid: true, see: 0.95, ...T }); }
    else for (let a = 0; a < wide + (f === 1 ? 2 : 0); a++) for (let b = 0; b < tall; b++) led(x + a * st * 0.8, y + b * st * 0.8 + a * st * 0.8 * slope, col, 0.95, T);
  }
  if (L.o.axis === false) return;
  const s = P.w * 0.03 * L.o.zoom; const t = (x, y, v, more) => k.text(X(x), Y(y), v, { s, al: 'l', b: 'm', c: pale, ...more });
  t(0.045, 0.25, k.fit(`${D.cols[0]} ${D.cols[D.C - 1]}`, P.w * 0.4, s));
  for (let i = 0; i < Math.min(3, D.R); i++) t(0.045, 0.405 + i * 0.016, k.fit(D.rows[i], P.w * 0.3, s), tell(L, D, i, D.C - 1));
  t(0.52, 0.318, k.fit(D.rows[Math.min(D.R - 1, 3)], P.w * 0.27, s), { al: 'r' }); t(0.52, 0.334, L.fmt(D.raw[Math.min(D.R - 1, 3)]?.[D.C - 1] ?? 0), { al: 'r' });
  const big = P.w * 0.105 * L.o.zoom;
  D.rows.slice(0, 3).forEach((v, i) => k.text(X(0.03), Y(0.865 + i * 0.05), k.fit(v, P.w * 0.7, big), { s: big, al: 'l', b: 'm', c: pale, w: 400, ...tell(L, D, i, D.C - 1) }));
}

// ---- mesa de operação: seis telas numa parede; cada uma lê a mesma tabela do seu jeito ---------------------------------------------------
export function opsdesk(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, dot, rect, w } = pen(L, 0.55);
  const [orange, blue, green, violet, yellow] = [0, 1, 2, 3, 4].map((i) => hex(L, i));
  const X = (t) => P.x + P.w * t; const Y = (t) => P.y + P.h * t;
  const red = tint(orange, '#ff1808', 0.5); const pale = tint(yellow, '#ffffff', 0.7); const teal = tint(green, '#80d8c8', 0.5);
  const s0 = P.w * 0.0165 * L.o.zoom; const words = L.o.axis !== false;
  const text = (x, y, t, c, more) => words && k.text(x, y, String(t), { s: s0, al: 'l', b: 'm', c, w: 600, ...more });
  const num = (r, c) => L.fmt(D.raw[r % D.R]?.[c % D.C] ?? 0);
  const box = (x, y, ww, h, c, z = 1.4) => line([[x, y], [x + ww, y], [x + ww, y + h], [x, y + h], [x, y]], c, z, { flat: true });
  const T = L.t == null ? 0 : L.t;
  // ---- 1. órbita: grade curva, trajeto tracejado e coluna de leituras
  { const [x, y, ww, h] = [X(0.185), Y(0.012), P.w * 0.785, P.h * 0.176];
    const M = D.R + 5; for (let i = 0; i < Math.min(16, M); i++) { const r = i % D.R; const yy = Y(0.02) + i * P.h * 0.0105; text(X(0.012), yy, k.fit(D.rows[r], P.w * 0.095, s0), orange, tell(L, D, r, D.C - 1)); text(X(0.165), yy, num(r, D.C - 1 - (i >= D.R ? 1 : 0)), orange, { al: 'r', ...tell(L, D, r, D.C - 1) }); if (i % 5 === 3) box(X(0.008), yy - P.h * 0.0048, P.w * 0.16, P.h * 0.0096, orange); }
    box(x, y, ww, h, tint(orange, '#201008', 0.5), 1);
    const clip = (p) => p[0] > x && p[0] < x + ww && p[1] > y && p[1] < y + h; const run = (pts, c, z, more) => { let o = []; for (const p of [...pts, null]) if (p && clip(p)) o.push(p); else { if (o.length > 1) line(o, c, z, more); o = []; } };
    const [gx, gy, R] = [x + ww * 0.92, y + h * 3.1, h * 3]; for (let i = 0; i < 15; i++) { const v = D.at(0.4, i / 15, true) ?? 0.5; run(Array.from({ length: 40 }, (_, q) => { const a = Math.PI + 0.12 + (q / 39) * 1.7; const rr = R * (1 - i * 0.062); return [gx + Math.cos(a) * rr * 1.25, gy + Math.sin(a) * rr]; }), teal, 1.1 + v, { see: 0.75, ...tell(L, D, 0, D.near(0.4, i / 15)[1]) }); }
    for (let i = 0; i < 16; i++) run(Array.from({ length: 30 }, (_, q) => { const a = Math.PI + 0.2 + (i / 15) * 1.5 + 0.25 * (q / 29); const rr = R * (1.02 - 0.75 * (q / 29)); return [gx + Math.cos(a) * rr * 1.25, gy + Math.sin(a) * rr]; }), teal, 1, { see: 0.6 });
    run(Array.from({ length: 40 }, (_, q) => { const a = 2.2 + (q / 39) * 2.5; return [x + ww * 0.36 + Math.cos(a) * h * 1.25, y + h * 0.95 + Math.sin(a) * h * 0.78]; }).filter((_, q) => Math.floor(q / 2) % 2 === 0 || q % 2), orange, 1.4, { dashed: true });
    dot(x + ww * 0.19, y + h * 0.36, P.w * 0.008, yellow); for (let i = 0; i < 6; i++) run([[x + ww * 0.58, y + h * (0.32 + i * 0.12)], [x + ww * (0.75 + 0.03 * i), y + h * (0.12 + i * 0.13)], [x + ww, y + h * (0.05 + i * 0.12)]], tint(orange, yellow, 0.3), 1.4, { see: 0.8 });
    const v = Math.min(D.R - 1, 1); for (const [bx, by, t, r] of [[0.32, 0.42, 0, 0], [0.67, 0.84, 1, v]]) { const q = words ? k.fit(`${D.rows[r]} ${num(r, D.C - 1)}`, ww * 0.26, s0 * 1.25) : ''; rect(x + ww * bx, y + h * by, ww * 0.29, h * 0.1, tint(red, '#000000', 0.72)); box(x + ww * bx, y + h * by, ww * 0.29, h * 0.1, red, 1.6); text(x + ww * (bx + 0.145), y + h * (by + 0.05), q, red, { s: s0 * 1.25, al: 'c', ...tell(L, D, r, D.C - 1) }); }
    for (let i = 0; i < 3; i++) { box(x + ww * (0.15 + i * 0.11), y + h * 0.1, ww * 0.095, h * 0.055, yellow, 1.1); text(x + ww * (0.197 + i * 0.11), y + h * 0.128, k.fit(`${D.cols[i % D.C]} ${num(0, i)}`, ww * 0.085, s0 * 0.7), yellow, { s: s0 * 0.7, al: 'c' }); } }
  // ---- 2. listagem vermelha: a tabela crua, em colunas de máquina
  { const x = X(0.006); let y = Y(0.217); const st = P.h * 0.0128; const cs = [0, 0.155, 0.24, 0.32]; const head = [L.o.axis === false ? '' : D.cols[0], ...[1, 2, 3].map((i) => D.cols[Math.min(D.C - 1, i * 2)])];
    head.forEach((t, i) => text(x + P.w * cs[i], y, k.fit(String(t), P.w * 0.08, s0 * 1.35), red, { s: s0 * 1.35 })); y += st; for (let i = 0; i < 19; i++) { if (i === 5 || i === 12 || i === 14) { y += st * 0.9; for (let q = 0; q < 30; q++) rect(x + P.w * 0.0125 * q, y - st * 0.5, P.w * 0.006, w * 1.6, red, { see: 0.8 }); continue; } const r = i % D.R; const b = Math.floor(i / D.R) * 3; text(x, y, k.fit(D.rows[r], P.w * 0.15, s0 * 1.35), red, { s: s0 * 1.35, ...tell(L, D, r, b % D.C) }); for (let q = 1; q < 4; q++) text(x + P.w * (cs[q] + 0.055), y, num(r, b + q), red, { s: s0 * 1.35, al: 'r', ...tell(L, D, r, (b + q) % D.C) }); y += st; } }
  // ---- 3. quadrícula azul: manchas da tabela em pixel e um maço de arcos brancos
  { const [x, y, ww, h] = [X(0.465), Y(0.205), P.w * 0.53, P.h * 0.325]; const top = P.h * 0.026;
    for (let i = 0; i < 5; i++) text(x + ww * (0.0 + 0.24 * i), y + top * 0.4, k.fit(`${D.rows[i % D.R]} ${num(i, 0)}`, ww * 0.22, s0 * 1.05), i % 2 ? yellow : orange, { s: s0 * 1.05, ...tell(L, D, i % D.R, 0) });
    const [gy, gh] = [y + top, h - top]; const n = 62; const st = ww / n; const m = Math.floor(gh / st); for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const v = D.at(b / m, a / n, true) ?? 0; const l = lump(a * 0.11 + 3, b * 0.1, 7) * 0.7 + v * 0.35; if (l > 0.56) rect(x + a * st, gy + b * st, st * 1.03, st * 1.03, tint(blue, '#000000', 0.42), { see: 0.95, ...tell(L, D, ...D.near(b / m, a / n)) }); if (l > 0.5 && luck(a, b + 90) < 0.035) rect(x + a * st, gy + b * st, st * 0.9, st * 0.9, [red, yellow, green, pale][Math.floor(luck(a, b) * 4)]); }
    for (let i = 0; i <= 15; i++) line([[x + (ww * i) / 15, gy], [x + (ww * i) / 15, gy + gh]], i === 7 ? red : tint(blue, '#4060ff', 0.4), i === 7 ? 2.4 : 1.5, { flat: true }); for (let j = 0; j <= 16; j++) line([[x, gy + (gh * j) / 16], [x + ww, gy + (gh * j) / 16]], j === 9 ? red : tint(blue, '#4060ff', 0.4), 1.5, { flat: true, dashed: j % 4 === 1 });
    for (let i = 0; i < 6; i++) { const v = D.get(i % D.R, D.C - 1) ?? 0.5; line(bezier([x + ww * (0.13 + 0.012 * i), gy + gh * (0.7 - i * 0.015)], [x + ww * 0.25, gy + gh * (0.02 + 0.05 * i + 0.1 * (1 - v))], [x + ww * 0.75, gy + gh * (0.02 + 0.05 * i + 0.1 * (1 - v))], [x + ww * (0.83 - 0.01 * i), gy + gh * (0.68 - i * 0.012)], 40), '#ffffff', 2.8, tell(L, D, i % D.R, D.C - 1)); }
    for (const [a, b, r] of [[0.04, 0.04, 0], [0.9, 0.04, 1], [0.04, 0.96, 2], [0.9, 0.96, 3]]) { rect(x + ww * a - ww * 0.03, gy + gh * b - P.h * 0.006, ww * 0.11, P.h * 0.012, '#000000'); text(x + ww * a - ww * 0.02, gy + gh * b, num(r, 1), green, { s: s0 * 1.2, ...tell(L, D, r % D.R, 1 % D.C) }); } }
  // ---- 4. leque de radar: anéis, raios e etiquetas de cada linha
  { const [x, y, ww, h] = [X(0), Y(0.535), P.w * 0.455, P.h * 0.392]; rect(x, y, ww, h, tint(violet, '#0a0614', 0.82)); const [cx, cy] = [x + ww * 0.62, y + h * 0.03]; const inn = (p) => p[0] >= x && p[0] <= x + ww && p[1] >= y && p[1] <= y + h; const run = (pts, c, z, more) => { let o = []; for (const p of [...pts, null]) if (p && inn(p)) o.push(p); else { if (o.length > 1) line(o, c, z, more); o = []; } };
    for (let i = 1; i <= 9; i++) run(Array.from({ length: 80 }, (_, q) => { const a = (q / 79) * Math.PI; return [cx + Math.cos(a) * i * h * 0.112, cy + Math.sin(a) * i * h * 0.112]; }), '#9cc0ff', 2, { see: 0.95 }); for (let i = 0; i < 15; i++) { const a = 0.12 + (i / 14) * 2.95; run(Array.from({ length: 30 }, (_, q) => [cx + Math.cos(a) * (q / 29) * h * 1.2, cy + Math.sin(a) * (q / 29) * h * 1.2]), i % 3 ? tint(orange, yellow, 0.35) : tint(green, '#50f090', 0.3), 1.5, { see: 0.9 }); }
    const m = Math.min(30, D.R * 3); for (let i = 0; i < m; i++) { const r = i % D.R; const c = (i * 5) % D.C; const v = D.get(r, c) ?? 0; const a = 0.3 + 2.6 * luck(i, 3) + 0.05 * Math.sin(T * TAU + i); const e = h * (0.1 + 0.82 * v); const [px, py] = [cx + Math.cos(a) * e, cy + Math.sin(a) * e]; if (!inn([px, py]) || px > x + ww * 0.86) continue; const q = P.w * 0.005; L.push({ k: 'poly', p: [[px, py - q], [px + q, py + q], [px - q, py + q]], c: i % 3 ? '#50e8e0' : yellow, solid: true, ...tell(L, D, r, c) }); text(px + q * 2, py, k.fit(D.rows[r], ww * 0.2, s0 * 0.95), i % 3 === 0 ? red : i % 3 === 1 ? '#e8b0ff' : '#70f0e8', { s: s0 * 0.95, ...tell(L, D, r, c) }); if (i % 3) text(px + q * 2, py + s0 * 1.05, num(r, c), '#e8b0ff', { s: s0 * 0.95 }); }
    const net = D.cols.map((_, c) => [x + ww * (0.05 + (0.9 * c) / Math.max(1, D.C - 1)), y + h * (0.02 + 0.2 * (1 - (D.get(0, c) ?? 0)))]); run(net, green, 2.2, tell(L, D, 0, 0)); }
  // ---- 5. barras de estado e globo de fio
  { const y = Y(0.54); for (let i = 0; i < Math.min(14, D.C + 4); i++) { const v = D.get(i % D.R, i % D.C) ?? 0; const c = [yellow, pale, green, red, orange, blue][i % 6]; rect(X(0.47 + (i % 7) * 0.075), y + Math.floor(i / 7) * P.h * 0.021, P.w * (0.012 + 0.055 * v), P.h * (0.007 + 0.006 * (i % 2)), c, tell(L, D, i % D.R, i % D.C)); }
    const [cx, cy, R] = [X(0.735), Y(0.762), Math.min(P.w * 0.258, P.h * 0.155)]; const G = (la, lo) => { const tl = 0.5; const [a, b, c] = [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; return [cx + a * R, cy - (b * Math.cos(tl) - c * Math.sin(tl)) * R, b * Math.sin(tl) + c * Math.cos(tl)]; };
    line(Array.from({ length: 91 }, (_, q) => [cx + Math.cos((q / 90) * TAU) * R, cy + Math.sin((q / 90) * TAU) * R]), pale, 1.8); for (let i = 0; i < 12; i++) line(Array.from({ length: 41 }, (_, q) => G((q / 40 - 0.5) * Math.PI, (i / 12) * Math.PI * 2 + 0.3 + T * TAU)).map((p) => [p[0], p[1]]), i % 4 === 0 ? green : tint(violet, '#808080', 0.45), i % 4 === 0 ? 2 : 1, { see: i % 4 === 0 ? 0.9 : 0.55 }); for (let i = -2; i <= 2; i++) line(Array.from({ length: 61 }, (_, q) => G(i * 0.5, (q / 60) * TAU)).map((p) => [p[0], p[1]]), i ? tint(violet, '#808080', 0.45) : pale, i ? 1 : 2.4, { see: i ? 0.5 : 1 });
    for (let i = 0; i < 40; i++) { const [r, c] = [i % D.R, (i * 7) % D.C]; const v = D.get(r, c) ?? 0; const p = G((v - 0.4) * 2.2, luck(i, 4) * TAU + T * TAU); if (p[2] < 0) continue; dot(p[0], p[1], P.w * (0.0018 + 0.0035 * v), [teal, red, violet, pale][i % 4], tell(L, D, r, c)); } line([G(0.7, 0.2), G(0.35, -0.7), G(0.05, -0.9), G(0.7, 0.2)].map((p) => [p[0], p[1]]), '#50d8e8', 2); text(cx, cy + R + s0 * 1.2, k.fit(`${D.cols[0]} ${D.cols[D.C - 1]} ${D.rows.slice(0, 3).join(' ')}`, P.w * 0.5, s0 * 0.9), pale, { s: s0 * 0.9, al: 'c' }); }
  // ---- 6. painel de baixo: mostradores e botões
  { const [y, h] = [Y(0.94), P.h * 0.056]; rect(X(0), y, P.w, h, '#242628'); let x = 0.015; [0.085, 0.13, 0.075, 0.2, 0.12, 0.25].forEach((ww, i) => { const r = i % D.R; rect(X(x), y + h * 0.16, P.w * ww, h * 0.7, i === 4 ? tint(green, '#003020', 0.55) : '#101214'); if (i === 0) { dot(X(x + ww / 2), y + h * 0.5, h * 0.24, tint(red, '#000000', 0.55)); dot(X(x + ww / 2), y + h * 0.5, h * 0.13, orange); } else if (i === 2 || i === 4) for (let q = 0; q < 4; q++) { const v = D.get(r, q) ?? 0; rect(X(x + 0.01), y + h * (0.27 + q * 0.14), P.w * (ww - 0.02) * (0.3 + 0.7 * v), h * 0.045, i === 4 ? '#60ffd0' : teal, tell(L, D, r, q % D.C)); } else { text(X(x + ww / 2), y + h * 0.36, k.fit(D.rows[r], P.w * ww * 0.86, s0 * 1.3), red, { s: s0 * 1.3, al: 'c', ...tell(L, D, r, D.C - 1) }); text(X(x + ww / 2), y + h * 0.64, num(r, D.C - 1), red, { s: s0 * 1.5, al: 'c' }); } x += ww + 0.022; }); }
}
