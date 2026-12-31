// Cartazes de dado, décima primeira parte: funil de luz, feixe, texto riscado, carta de voo e painel de cabos.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck } from './signal.js';
import { full as hex, tint, lump } from './signal7.js';
import { page } from './signal8.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const solid = { solid: true };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const ground = (L) => (typeof L.ground === 'string' ? L.ground : typeof L.bg === 'string' ? L.bg : '#101010');
// tinta que soma precisa de papel: com fundo escuro entra a cor mais clara da paleta, quase branca
const lit = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11; };
const sheet = (L) => (lit(ground(L)) > 120 ? ground(L) : tint([...L.colors].sort((a, b) => lit(b) - lit(a))[0], '#ffffff', 0.55));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

/** Tela de luz: tudo soma, como em foto de longa exposição. */
export const glowSheet = (bg) => {
  let A; let W; let H;
  return {
    open(w, h) { W = w; H = h; A = new Float32Array(w * h * 3); return this; },
    dot(x, y, r, c, a) { const R = Math.ceil(r * 2.6); for (let j = Math.max(0, Math.floor(y - R)); j <= Math.min(H - 1, y + R); j++) for (let i = Math.max(0, Math.floor(x - R)); i <= Math.min(W - 1, x + R); i++) { const d = ((i - x) ** 2 + (j - y) ** 2) / (r * r); if (d > 6.5) continue; const k = a * Math.exp(-d); const q = (j * W + i) * 3; A[q] += c[0] * k; A[q + 1] += c[1] * k; A[q + 2] += c[2] * k; } },
    // traço que muda de cor: anda coluna por coluna e espalha na vertical
    col(x, y, r, c, a) { if (x < 0 || x >= W) return; const R = Math.ceil(r * 2.6); for (let j = Math.max(0, Math.floor(y - R)); j <= Math.min(H - 1, y + R); j++) { const d = ((j - y) / r) ** 2; if (d > 6.5) continue; const k = a * Math.exp(-d); const q = (j * W + x) * 3; A[q] += c[0] * k; A[q + 1] += c[1] * k; A[q + 2] += c[2] * k; } },
    box(x, y, w, h, s, c, a) { for (let j = Math.max(0, Math.floor(y - s * 3)); j <= Math.min(H - 1, y + h + s * 3); j++) for (let i = Math.max(0, Math.floor(x - s * 3)); i <= Math.min(W - 1, x + w + s * 3); i++) { const dx = Math.max(x - i, i - x - w, 0); const dy = Math.max(y - j, j - y - h, 0); const k = a * Math.exp(-(dx * dx + dy * dy) / (s * s)); if (k < 0.004) continue; const q = (j * W + i) * 3; A[q] += c[0] * k; A[q + 1] += c[1] * k; A[q + 2] += c[2] * k; } },
    close(d) { for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { for (let e = 0; e < 3; e++) { const v = A[j + e]; d[i + e] = clamp(bg[e] + (v > 190 ? 190 + (v - 190) * 0.42 : v), 0, 255); } d[i + 3] = 255; } },
  };
};

// ---- funil de luz: uma parede de quadrados acesos que se separa em poucas filas ---------------------------------------------------------
export function lightfunnel(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const F = clamp(Math.round(L.o.levels), 1, 12); // filas
  const N = clamp(Math.round(L.o.bins), 4, 60); // linhas da parede
  const cols = Array.from({ length: F }, (_, i) => rgb(hex(L, i)));
  const T = L.t || 0;
  const fill = (d, W, H) => {
    const G = glowSheet(rgb(ground(L))).open(W, H);
    const wall = L.o.floor; // até onde vai a parede
    const s = (H * 0.8) / N; const C = Math.max(2, Math.floor((W * wall) / (s * 1.18)));
    const blur = Math.max(0.6, s * 0.2 * L.o.blur); const z = s * 0.62 * L.o.thick;
    const y0 = H * 0.1;
    for (let j = 0; j < N; j++) for (let i = 0; i < C; i++) {
      const u = i / C; const id = (i + Math.floor(T * C)) % C;
      const v = D.get(j % D.R, id % D.C) ?? 0;
      if (luck(id, j + 3) > (0.3 + 0.5 * v) * (0.55 + 0.6 * smooth(u * 3)) * L.o.sheer) continue;
      // cada quadrado puxa pra cor da fila mais perto, mas mistura
      const near = clamp(Math.round((j / (N - 1)) * (F - 1) + (luck(id * 3, j) - 0.5) * 3.2), 0, F - 1);
      const lit = (0.45 + 0.75 * luck(id, j * 5 + 1)) * (0.35 + 0.65 * smooth(u * 4));
      const c = cols[near]; const white = luck(id * 7, j) < 0.34 ? 90 : 0;
      G.box(W * 0.02 + i * s * 1.18 + (luck(i, j) - 0.5) * s * 0.3, y0 + j * s, z * (1 + 0.5 * luck(id, j + 8)), z, blur, c.map((q) => q + white), 0.8 * lit * L.o.glow);
    }
    const [xa, xb] = [W * (wall + 0.03), W * (wall + 0.3)];
    const ys = (f) => H * (0.5 + (f - (F - 1) / 2) * (0.5 / Math.max(3, F - 0.5)));
    const many = clamp(Math.round(L.o.rills), 1, 60);
    for (let f = 0; f < F; f++) {
      const fv = D.get(f % D.R, D.C - 1) ?? 0; const wide = 0.2 + 0.26 * fv;
      const home = (f + 0.5) / F;
      for (let q = 0; q < many; q++) {
        const a = clamp(home + ((q + 0.5) / many - 0.5) * 2 * wide + (luck(q, f) - 0.5) * 0.05, 0.01, 0.99);
        const ya = y0 + a * H * 0.8; const yb = ys(f);
        for (let x = Math.floor(xa - s); x < xb; x++) { const t = clamp((x - xa) / (xb - xa), 0, 1); const e = smooth(t ** 0.86); const y = mix(ya, yb, e); G.col(x, y, Math.max(0.55, H * 0.0016 * L.o.weight * (1 + t)), cols[f], (0.24 + 0.5 * t * t) * clamp((x - xa + s) / s, 0, 1) * L.o.glow); }
      }
      for (let x = Math.floor(xb - W * 0.05); x < xb + W * 0.012; x++) { const t = (x - xb + W * 0.05) / (W * 0.062); G.col(Math.floor(x), ys(f), H * mix(0.03, 0.007, t), cols[f], 0.34 * t * L.o.glow); }
      const M = Math.floor((W * 0.98 - xb) / (s * 1.18));
      for (let i = 0; i < M; i++) { const fade = (1 - i / M) ** 1.1 * (0.75 + 0.3 * luck(i + Math.floor(T * 40), f)); G.box(xb + W * 0.012 + i * s * 1.18, ys(f) - z / 2, z, z, blur, cols[f], fade * 0.8 * L.o.glow); }
    }
    G.close(d);
  };
  L.push({ k: 'field', ...P, px: 1300, fill, ramp: L.colors });
  for (let r = 0; r < D.R; r++) for (let c = 0; c < D.C; c++) L.push({ k: 'rect', x: P.x + (c / D.C) * P.w * L.o.floor, y: P.y + P.h * (0.1 + (0.8 * r) / D.R), w: (P.w * L.o.floor) / D.C, h: (P.h * 0.8) / D.R, c: hex(L, r), ...solid, see: 0.001, ...tell(L, D, r, c) });
}

// ---- feixe: cada fio sai da sua altura, passa por um ponto só e abre do outro lado ----------------------------------------------------------
export function lightpinch(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.rills), 4, 400);
  const cols = (L.palette?.length ? L.palette : L.colors || ['#ffffff']).map(rgb); const K = cols.length;
  const T = L.t || 0;
  const pal = (t) => { const x = (((t % 1) + 1) % 1) * K; const i = Math.floor(x); const f = smooth(x - i); return [0, 1, 2].map((e) => mix(cols[i % K][e], cols[(i + 1) % K][e], f)); };
  const fill = (d, W, H) => {
    const G = glowSheet(rgb(ground(L))).open(W, H);
    const px = W * clamp(0.5 + 0.2 * (L.o.lean || 0), 0.1, 0.9); const cy = H * 0.5;
    for (let i = 0; i < N; i++) {
      const [r, c] = [i % D.R, Math.floor(i / D.R) % D.C]; const v = D.get(r, c) ?? 0;
      const a = N > 1 ? i / (N - 1) - 0.5 : 0;
      const left = a * H * 0.5 * L.o.tall * (0.86 + 0.28 * v) + (luck(i, 2) - 0.5) * H * 0.03;
      const right = a * H * 0.96 * L.o.tall * (0.82 + 0.3 * (D.get((r + 3) % D.R, c) ?? 0)) + (luck(i, 4) - 0.5) * H * 0.02;
      const x0 = W * (0.03 + 0.13 * luck(i, 5) * (1 - Math.abs(a))); const x1 = W * (0.985 - 0.05 * luck(i, 6) * Math.abs(a) * 2);
      const lit = (0.35 + 0.65 * luck(i, 7)) * L.o.glow; const own = (luck(i, 8) - 0.5) * 0.24;
      for (let x = Math.floor(x0); x < x1; x++) {
        const side = x < px; const t = side ? (px - x) / (px - W * 0.03) : (x - px) / (W * 0.985 - px);
        const e = smooth(clamp(t, 0, 1) ** (1.05 / L.o.bend)); const y = cy + (side ? left : right) * e;
        // cor corre no comprimento: do miolo pra ponta
        const col = pal(t * 0.8 + own * t + (side ? 0.1 : 0) * t - T); const near = 1 + 0.5 * Math.exp(-((t / 0.12) ** 2));
        const end = clamp((1 - t) * 9, 0.16, 1); const white = smooth((t - 0.9) * 8) * 90 * (luck(i, 9) < 0.5 ? 1 : 0.3);
        G.col(x, y, Math.max(0.6, H * 0.0021 * L.o.weight), col.map((q) => q + white), 0.36 * lit * near * end * clamp(0.05 + e * 2.6, 0.05, 1) * (0.5 + 0.5 * (N < 120 ? 1 : 120 / N) + 0.2));
      }
    }
    G.close(d);
  };
  L.push({ k: 'field', ...P, px: 1300, fill, ramp: L.colors });
  for (let r = 0; r < D.R; r++) L.push({ k: 'rect', x: P.x, y: P.y + (r / D.R) * P.h, w: P.w, h: P.h / D.R, c: hex(L, r), ...solid, see: 0.001, ...tell(L, D, r, 0) });
}

// ---- texto riscado: a tabela datilografada bem miúda, e a tinta do marcador do tamanho do valor ------------------------------------------------
export function redacted(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const lines = clamp(Math.round(L.o.rills), 12, 160);
  const bars = clamp(Math.round(L.o.pieces), 0, 30);
  const paper = rgb(sheet(L)).map((q) => q / 255); const dark = '#1c1814';
  const M = Array.from({ length: bars }, (_, i) => {
    const [r, c] = [i % D.R, (i * 2) % D.C]; const v = D.get(r, c) ?? 0;
    const big = i % 5 === 4; const pale = i % 5 === 3; const slim = i % 3 === 0;
    const y = 0.07 + (0.72 * (i + 0.5)) / bars + (luck(i, 1) - 0.5) * 0.03;
    const w = 0.2 + 0.36 * v; const x = 0.32 + (luck(i, 2) - 0.5) * 0.12;
    return { r, c, x, y, w, h: (big ? 0.088 : pale ? 0.1 : slim ? 0.013 : 0.026) * L.o.thick, ink: big ? [0.05, 0.05, 0.06] : rgb(hex(L, i)).map((q) => q / 255), two: rgb(hex(L, i + 1)).map((q) => q / 255), pale, big, ramp: !big && !pale && i % 4 === 2, id: i };
  });
  const fill = (d, W, H) => {
    const A = new Float32Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = 1 - 0.045 * lump(x / 9, y / 9, 2) - 0.03 * luck(x, y) - 0.03 * lump(x / 160, y / 200, 5); const q = (y * W + x) * 3; for (let e = 0; e < 3; e++) A[q + e] = paper[e] * g; }
    for (const m of M) {
      const [x0, x1, y0, y1] = [m.x * W, (m.x + m.w) * W, m.y * H, (m.y + m.h) * H]; const tail = W * 0.09 * L.o.bend;
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) {
        const q1 = (y - y0) / (y1 - y0); const rowInk = 0.86 + 0.24 * luck(y, m.id) - 0.12 * lump(q1 * 7, m.id, 4);
        const [ta, tb] = [tail * (0.3 + 0.9 * luck(Math.floor(y / 2), m.id + 1)), tail * (0.3 + 0.9 * luck(Math.floor(y / 2), m.id + 2))];
        for (let x = Math.max(0, Math.floor(x0 - ta)); x < Math.min(W, x1 + tb); x++) {
          // na ponta a tinta falha em risquinho em pé, igual leitura de scanner
          const out = x < x0 ? (x0 - x) / ta : x > x1 ? (x - x1) / tb : 0;
          let a = Math.min(1, (m.pale ? 0.26 : 0.93) * rowInk * (0.93 + 0.12 * luck(x, m.id + 9)) * L.o.sheer);
          if (out > 0) a *= (1 - out) * (luck(Math.floor(x / 1.6), m.id + 5) < 0.72 - 0.4 * out ? 0.85 : 0.12);
          const edge = !m.pale && !m.big && Math.abs(out ? 9 : Math.min(x - x0, x1 - x)) < W * 0.012 ? 0.4 : 0;
          const t = clamp((x - x0) / (x1 - x0), 0, 1); const j = (y * W + x) * 3;
          for (let e = 0; e < 3; e++) { const c = m.ramp ? mix(m.ink[e], m.two[e], t) : m.ink[e]; A[j + e] *= 1 - a + a * c * (1 - edge * 0.6); }
        }
      }
    }
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { for (let e = 0; e < 3; e++) d[i + e] = clamp(A[j + e] * 255, 0, 255); d[i + 3] = 255; }
  };
  L.push({ k: 'field', ...P, px: 1100, fill, ramp: L.colors });
  // texto: nome, coluna e número de verdade, em sequência, sem inventar palavra
  const lh = (P.h * 0.92) / lines; const s = lh * 0.8;
  const cell = (n) => { const [r, c] = [n % D.R, Math.floor(n / D.R) % D.C]; return `${D.rows[r] ?? ''} ${D.cols[c] ?? ''} ${L.fmt(D.raw[r]?.[c] ?? 0)}`.trim(); };
  let n = 0;
  if (L.o.axis) for (let i = 0; i < lines; i++) {
    const block = Math.floor(i / 7); if (luck(block, 3) < 0.2 * L.o.gap * 5) { n++; continue; }
    const x = P.x + P.w * (0.05 + 0.32 * luck(block, 4) + 0.1 * luck(i, 5)); const wide = Math.max(P.w * 0.1, (P.x + P.w * 0.94 - x) * (0.25 + 0.75 * luck(i, 6)));
    let t = cell(n++); let guard = 0; while (k.fit(t, wide, s, 500) === t && guard++ < 12) t += `  ${cell(n++)}`;
    k.text(x, P.y + P.h * 0.035 + i * lh, k.fit(t, wide, s, 500).replace(/…$/, ''), { s, w: luck(block, 8) < 0.3 ? 700 : 500, al: 'l', b: 'm', c: dark });
    if (luck(i, 9) < 0.12) L.push({ k: 'rect', x: x + wide * 0.3, y: P.y + P.h * 0.035 + (i - 0.4) * lh, w: wide * 0.4 * luck(i, 10), h: lh * 0.8, c: dark, ...solid, see: 0.75 });
  }
  M.forEach((m) => L.push({ k: 'rect', x: P.x + m.x * P.w, y: P.y + m.y * P.h, w: m.w * P.w, h: m.h * P.h, c: dark, ...solid, see: 0.001, ...tell(L, D, m.r, m.c) }));
}

// ---- carta de voo: anéis abertos, rotas em leque e etiquetas que se amontoam perto do centro ------------------------------------------------
export function flightchart(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const w = L.u * L.o.weight; const u = Math.min(P.w, P.h);
  const line = (p, c, z = 1, more) => L.push({ k: 'line', p, c, w: w * z, flat: true, sharp: true, ...more });
  const [cx, cy] = [P.x + P.w * 0.58, P.y - P.h * 0.02]; const far = Math.hypot(P.w, P.h);
  const at = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const inside = ([x, y]) => x > P.x && x < P.x + P.w && y > P.y && y < P.y + P.h;
  const span = (p, c, z, m) => { let run = []; for (const q of p) { if (inside(q)) run.push(q); else { if (run.length > 1) line(run, c, z, m); run = []; } } if (run.length > 1) line(run, c, z, m); };
  const white = '#d8dce8';
  const [rose, amber, blue, green, violet, cyan] = [0, 1, 2, 3, 4, 5].map((i) => hex(L, i));
  const R = clamp(Math.round(L.o.levels), 0, 16); const step = (u * 0.21) * L.o.zoom;
  for (let i = 1; i <= R; i++) span(Array.from({ length: 160 }, (_, q) => at(i * step, (q / 159) * Math.PI)), i % 4 === 0 ? blue : white, 1.5);
  // rotas: um leque, cada uma no ângulo do seu item
  const N = clamp(Math.round(L.o.pieces), 0, 60); const ang = (i) => 0.12 + ((i + 0.5) / Math.max(1, N)) * (Math.PI - 0.24) + (luck(i, 1) - 0.5) * 0.12;
  for (let i = 0; i < N; i++) span(Array.from({ length: 60 }, (_, q) => at(step * 0.45 + (q / 59) * far, ang(i))), amber, 1.3);
  // fronteiras: polígonos retos em azul e uma costa em ziguezague
  const zig = (seed, c, n, r0, r1, a0, a1, rough) => span(Array.from({ length: n * 8 }, (_, q) => { const t = q / (n * 8 - 1); const i = Math.floor(t * n); const f = t * n - i; const kk = (j) => at(mix(r0, r1, j / n) * step * (1 + rough * (luck(j, seed) - 0.5)), mix(a0, a1, j / n)); const [a, b] = [kk(i), kk(i + 1)]; return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; }), c, 1.4);
  zig(3, blue, 7, 1.4, 2.3, 0.1, 2.9, 0.5); zig(5, blue, 5, 2.6, 3.9, 0.7, 2.2, 0.3); zig(7, green, 26, 1.2, 2.8, 2.1, 2.95, 0.35); zig(9, green, 4, 3.2, 3.6, 0.2, 2.8, 0.06); zig(12, tint(cyan, green, 0.5), 30, 1.0, 1.5, 1.9, 3.0, 0.4);
  const s = u * 0.026 * L.o.thick; const T = (x, y, t, c, m) => k.text(x, y, String(t), { s, w: 600, al: 'l', b: 'm', c, ...m });
  // pontos fixos: triângulo na rota, com o nome
  D.rows.slice(0, N ? 60 : 0).forEach((t, i) => { const v = D.get(i, 0) ?? 0; const [x, y] = at(step * (0.75 + 4.4 * ((i * 0.618) % 1)), ang((i * 5) % N)); if (!inside([x, y])) return; const z = s * 0.42; L.push({ k: 'poly', p: [[x, y - z], [x + z, y + z * 0.8], [x - z, y + z * 0.8]], c: tint(amber, '#ffffff', 0.4), ...solid, ...tell(L, D, i, 0) }); if (L.o.axis) T(x + z * 1.8, y, k.fit(String(t).toUpperCase(), P.w * 0.18, s, 600), rose, { rot: -0.08 }); void v; });
  // aviões: a distância é o valor; o nome e o número vão na etiqueta
  const J = clamp(Math.round(L.o.bins), 0, 300); const move = (L.t || 0) * TAU;
  for (let i = 0; i < J; i++) {
    const [r, c] = [i % D.R, (Math.floor(i / D.R) + i) % D.C]; const v = D.get(r, c) ?? 0; const crowd = i % 3 === 0;
    const a = crowd ? 0.5 + 2.2 * luck(i, 3) : 0.35 + 2.5 * ((Math.floor(i / 3) * 0.382 + luck(i, 4) * 0.12) % 1);
    const rr = step * (crowd ? 0.35 + 1.1 * v : 1.3 + 3.6 * (0.55 * v + 0.45 * luck(i, 5))) * (1 + 0.02 * Math.sin(move + i));
    const [x, y] = at(rr, a); if (!inside([x, y])) continue;
    const col = [violet, tint(amber, '#ffff40', 0.5), cyan, violet, white, cyan][i % 6]; const z = s * 0.34;
    line([[x - z, y - z], [x + z, y - z], [x + z, y + z], [x - z, y + z], [x - z, y - z]], tint(green, '#80ffd0', 0.4), 1.3, tell(L, D, r, c)); L.push({ k: 'dot', x, y, r: z * 0.25, c: green, ...solid });
    const [lx, ly] = [x + s * (1.1 + luck(i, 6)), y - s * (1.4 + 1.4 * luck(i, 7))]; line([[x + z, y - z], [lx, ly + s * 0.6]], '#ffffff', 1.2);
    if (L.o.axis && lx < P.x + P.w - s) { T(lx, ly - s * 0.5, k.fit(String(D.rows[r]).toUpperCase(), P.x + P.w - lx, s, 600), col, { rot: -0.04 }); T(lx, ly + s * 0.55, k.fit(`${L.fmt(D.raw[r]?.[c] ?? 0)} ${String(D.cols[c] ?? '').toUpperCase()}`, P.x + P.w - lx, s, 600), col, { rot: -0.04 }); }
  }
  const [mx, my] = [P.x + P.w * 0.36, P.y + P.h * 0.87]; line([[mx - s * 0.7, my], [mx + s * 0.7, my]], rose, 1.6); line([[mx, my - s * 0.7], [mx, my + s * 0.7]], rose, 1.6);
}

// ---- painel de cabos: máquina translúcida acesa de um lado, e cada cabo no comprimento do seu valor --------------------------------------------
export function cablerack(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const u = Math.min(P.w, P.h); const bg = rgb(ground(L));
  const [blue, red] = [hex(L, 0), hex(L, 1)]; const glowA = rgb(tint(blue, '#8890ff', 0.4)); const glowB = rgb(hex(L, 4)); const T = L.t || 0;
  const G0 = clamp(Math.round(L.o.levels), 1, 9); const wide = 0.34 * L.o.zoom;
  const jacks = Array.from({ length: G0 }, (_, i) => ({ y: 0.33 + (0.47 * (i + 0.5)) / G0, h: (0.47 / G0) * 0.72, v: D.get(i % D.R, 0) ?? 0 }));
  const fill = (d, W, H) => {
    const A = glowSheet(bg).open(W, H);
    const tube = (x0, y0, x1, y1, c, a, id) => { for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) { const e = Math.min(x - x0, x1 - x) / (W * 0.012); const rim = Math.exp(-e * e) * 0.9; const seg = luck(Math.floor(x / (W * 0.007)), id) * 0.35; for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) { const q = (y - y0) / (y1 - y0) - 0.5; const v = a * (0.12 + 0.55 * Math.exp(-(((q + 0.27) / 0.09) ** 2)) + 0.28 * Math.exp(-(((q - 0.38) / 0.05) ** 2)) + 0.5 * (Math.abs(q) > 0.47 ? 1 : 0) + rim + seg + 0.12 * lump(x / 30, y / 12, id)); A.col(x, y, 0.8, c, v * 0.5); } } };
    // corpo: caixa, cúpula e turbilhão
    tube(-W * 0.02, H * 0.29, W * wide * 0.5, H * 0.8, glowA, 0.55, 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W * 0.34; x++) { const r1 = Math.hypot(x - W * 0.02, y - H * 0.17) / (W * 0.27 * L.o.zoom); const r2 = Math.hypot(x + W * 0.02, y - H * 0.82) / (W * 0.27 * L.o.zoom); let v = 0; if (r1 < 1) v += 0.2 + 0.55 * r1 ** 6 + 0.35 * Math.exp(-(((r1 - 0.45) / 0.05) ** 2)) + 0.22 * lump(x / 40, y / 40, 1); if (r2 < 1) v += 0.18 + 0.5 * r2 ** 7 + 0.4 * Math.max(0, Math.sin(r2 * 34 + 5 * lump(x / 45, y / 45, 7) + T * TAU)) ** 3; if (v) A.col(x, y, 0.8, glowA, v * 0.55 * L.o.glow); }
    jacks.forEach((j, i) => { const a = L.o.glow * (0.7 + 0.6 * j.v); const c = i % 2 ? glowB : glowA; const y = j.y * H; const h = j.h * H; tube(W * wide * 0.4, y - h / 2, W * wide * 0.72, y + h / 2, c, a, i + 11); tube(W * wide * 0.72, y - h * 0.4, W * wide * 0.92, y + h * 0.4, c, a, i + 21); tube(W * wide * 0.92, y - h * 0.27, W * wide * 1.08, y + h * 0.27, glowA, a * 1.15, i + 31); });
    A.close(d);
  };
  L.push({ k: 'field', ...P, px: 1000, fill, ramp: L.colors });
  const X = (a) => P.x + a * P.w; const Y = (a) => P.y + a * P.h;
  const thin = (p, c, z = 1, see = 0.8) => L.push({ k: 'line', p, c, w: 0.7 * L.u * z, flat: true, sharp: true, see });
  const frame = (x0, y0, x1, y1, c, see) => thin([[X(x0), Y(y0)], [X(x1), Y(y0)], [X(x1), Y(y1)], [X(x0), Y(y1)], [X(x0), Y(y0)]], c, 1, see);
  // cabos: brilho, corpo, sombra de baixo e reflexo de cima
  const N = clamp(Math.round(L.o.rills), 0, 120); const inks = L.palette?.length ? L.palette : L.colors || ['#ffffff'];
  for (let i = 0; i < N; i++) {
    const [r, c] = [i % D.R, Math.floor(i / D.R) % D.C]; const v = D.get(r, c) ?? 0; const j = jacks[i % G0]; const col = inks[i % inks.length];
    const ya = i % 5 === 0 ? j.y : 0.4 + 0.2 * luck(i, 2); const xa = i % 5 === 0 ? wide * 1.06 : 0.02 + 0.1 * luck(i, 3);
    const yb = 0.62 + 0.2 * luck(i, 4); const xb = wide * (0.95 + 0.2 * luck(i, 5)); const reach = wide + (0.12 + 0.36 * v) * L.o.bend; const sway = 0.006 * Math.sin(T * TAU + i);
    const pts = Array.from({ length: 49 }, (_, q) => { const t = q / 48; const m = 1 - t; const [c1, c2] = [[xa + (reach - xa) * 1.25, ya + (i % 5 === 0 ? 0.01 : 0.12)], [xa + (reach - xa) * 1.3, yb + 0.01]]; return [X(m ** 3 * xa + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t ** 3 * xb), Y(m ** 3 * ya + 3 * m * m * t * (c1[1] + sway) + 3 * m * t * t * (c2[1] + sway) + t ** 3 * yb)]; });
    const w = u * 0.011 * L.o.weight * (0.75 + 0.5 * luck(i, 6)); const go = (dw, cc, see, dy = 0) => L.push({ k: 'line', p: pts.map(([x, y]) => [x, y + dy]), w: dw, c: cc, flat: true, see, ...tell(L, D, r, c) });
    go(w * 2.6, col, 0.1 * L.o.glow); const deep = tint(col, '#000000', 0.25 * luck(i, 8)); go(w, tint(col, '#000000', 0.66), 1); go(w * 0.66, deep, 0.95, -w * 0.08); go(w * 0.16, tint(col, '#ffffff', 0.5), 0.7, -w * 0.24);
  }
  frame(0.02, 0.06, 0.17 * L.o.zoom + 0.1, 0.28, blue, 0.8); jacks.forEach((j, i) => { frame(wide * 0.5, j.y - j.h * 0.62, wide * 1.12, j.y + j.h * 0.56, i % 2 ? red : tint(blue, '#ffffff', 0.4), 0.85); frame(wide * 0.62, j.y - j.h * 0.3, wide * 0.98, j.y + j.h * 0.7, i % 3 ? hex(L, 2) : hex(L, 3), 0.5); });
  // leitura do lado: nome e número em vermelho e azul
  if (L.o.axis) {
    const s = u * 0.0135; const text = (x, y, t, c) => k.text(X(x), Y(y), t, { s, w: 600, al: 'l', b: 'm', c });
    D.rows.slice(0, 22).forEach((t, i) => { const y = 0.1 + i * 0.038 + 0.03 * luck(i, 7); text(0.76, y, k.fit(String(t), P.w * 0.2, s, 600), i % 3 === 1 ? blue : red); text(0.768, y + 0.013, L.fmt(D.raw[i]?.[0] ?? 0), i % 2 ? red : blue); for (let q = 0; q < 4; q++) L.push({ k: 'rect', x: X(0.752 + 0.05 * luck(i, q)), y: Y(y + 0.022 + 0.003 * q), w: P.w * 0.02 * luck(q, i + 3), h: 0.8 * L.u, c: red, ...solid }); });
    D.cols.filter(Boolean).slice(0, 10).forEach((t, i) => { const y = 0.13 + i * 0.05; text(i < 3 ? 0.22 + 0.13 * i : 0.45, i < 3 ? 0.17 : y, k.fit(`${t} ${L.fmt(D.raw[0]?.[i] ?? 0)}`, P.w * 0.2, s, 600), i % 2 ? red : blue); });
  }
  thin([[X(0.45), Y(0.19)], [X(0.43), Y(0.22)], [X(0.55), Y(0.22)]], blue, 1.2); thin([[X(0.54), Y(0.23)], [X(0.54), Y(0.34)]], blue, 1);
}
