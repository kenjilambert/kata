// Cartazes de dado, décima segunda parte: enxame de blocos, campo de nós, núcleo, curva em
// nuvem, máquina de discos, clarão medido, rastro de pontos e mostrador de rede.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck } from './signal.js';
import { full as hex, tint, lump } from './signal7.js';
import { page } from './signal8.js';
import { glowSheet } from './signal18.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const solid = { solid: true };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const ground = (L) => (typeof L.ground === 'string' ? L.ground : typeof L.bg === 'string' ? L.bg : '#101010');
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const size = (L) => (L.palette?.length ? L.palette : L.colors || ['#ffffff']).length;
/** Cor que corre pela paleta, na ordem dela. */
const run = (L) => {
  const C = Array.from({ length: size(L) }, (_, i) => rgb(hex(L, i)));
  return (t) => { const x = clamp(t, 0, 0.9999) * (C.length - 1); const i = Math.floor(x); const f = smooth(x - i); return [0, 1, 2].map((e) => mix(C[i][e], (C[i + 1] || C[i])[e], f)); };
};
const css = (c, a = 1) => `rgba(${c.map((q) => Math.round(clamp(q, 0, 255))).join(',')},${a})`;
const ring = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(mix(a0, a1, i / n)) * r, cy + Math.sin(mix(a0, a1, i / n)) * r]);
// posição por mark invisível: deixa apontar um número mesmo no desenho feito em pixel
const feel = (L, D, x, y, w, h, r, c) => L.push({ k: 'rect', x, y, w, h, c: hex(L, 0), ...solid, see: 0.001, ...tell(L, D, r, c) });

/** Cada coluna da tabela é um trecho da massa; o valor diz até onde os blocos sobem. */
export function voxelswarm(L) {
  const S = page(L, { most: 200 }); if (!S) return;
  const { D, P } = S; const N = clamp(Math.round(L.o.bins), 20, 4000); const T = (L.t || 0) * TAU; const bg = rgb(ground(L));
  const u = Math.min(P.w, P.h); const [cx, cy] = [P.x + P.w / 2, P.y + P.h * 0.62]; const W = P.w * 0.86 * L.o.zoom;
  const got = [];
  for (let i = 0; i < N; i++) {
    const x = luck(i, 1); const v = D.at(x, luck(i, 9)); const h = luck(i, 2); const [r, c] = D.near(x, luck(i, 9));
    // embaixo a massa é densa; em cima só a borda da curva solta poeira
    const arm = clamp(v ** 1.3 * 1.15, 0.03, 1.2); const loose = h > 0.62; const e = 1 - Math.abs(x - 0.5) * 2; const body = (0.12 + 0.3 * v + 0.16 * lump(x * 7, 1)) * smooth(e * 5 + 0.12); const y = loose ? arm * (0.3 + 0.75 * luck(i, 3) ** 0.8) * (0.55 + 0.75 * lump(x * 9, 4)) * smooth(e * 6) : (luck(i, 3) - 0.5) * body * 1.7;
    got.push({ i, x, y, loose, v, r, c });
  }
  got.sort((a, b) => a.loose - b.loose || a.y - b.y);
  for (const q of got) {
    const { i, loose } = q; const fine = luck(i, 5); const g = u * 0.036 * L.o.thick; const s = loose ? g * (0.06 + 0.3 * fine ** 4) : g * (0.18 + 0.82 * fine ** 1.3);
    let x = cx + (q.x - 0.5) * W * (loose ? 1 : 0.94) + Math.sin(T + i) * u * 0.006 * L.o.bend; let y = cy - q.y * P.h * 0.62 * L.o.tall + Math.cos(T + i * 1.7) * u * 0.006 * L.o.bend;
    if (!loose) { x = Math.round(x / (g * 0.5)) * g * 0.5; y = Math.round(y / (g * 0.5)) * g * 0.5; }
    const col = rgb(hex(L, Math.floor(luck(Math.floor(q.x * 34), Math.floor(q.y * 22)) * size(L)))); const dim = loose ? 0.6 + 0.4 * luck(i, 6) : 0.16 + 0.66 * luck(i, 6) ** 1.3;
    const m = [0, 1, 2].map((e) => mix(bg[e], col[e], clamp(dim * L.o.glow, 0, 1)));
    L.push({ k: 'rect', x: x - s / 2, y: y - s / 2, w: s, h: s, c: css(m), ...solid, ...tell(L, D, q.r, q.c) });
  }
  // fios finos ligam os topos
  const n = clamp(Math.round(L.o.rills), 0, 120);
  for (let i = 0; i < n; i++) { const a = got[Math.floor(luck(i, 11) * got.length)]; const p = [[cx + (a.x - 0.5) * W, cy - a.y * P.h * 0.62 * L.o.tall]]; for (let j = 0; j < 9; j++) { const l = p.at(-1); p.push([l[0] + (luck(i, j + 20) - 0.5) * u * 0.03, l[1] - u * 0.018 * (luck(i, j + 40) - 0.2)]); } L.push({ k: 'line', p, c: css(rgb(hex(L, i)).map((q) => q * 0.75)), w: L.u * 0.35 * L.o.weight, flat: true, sharp: true }); }
}

/** Número alto vira nó no mapa: a forma do nó muda com o tamanho do valor. */
export function nodefield(L) {
  const S = page(L, { most: 400 }); if (!S) return;
  const { D, P, k } = S; const n = clamp(Math.round(L.o.bins), 6, 40); const g = P.w / n; const m = Math.max(4, Math.round(P.h / g)); const h = P.h / m; const w = L.u * 0.5 * L.o.weight; const T = (L.t || 0) * TAU;
  const [rose, pale, blue, sky, teal] = [0, 1, 2, 3, 4].map((i) => hex(L, i)); const on = new Map();
  const line = (p, c, z = 1, more) => L.push({ k: 'line', p, c, w: w * z, flat: true, sharp: true, ...more });
  const bgc = ground(L);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = D.at((i + 0.5) / n, (j + 0.5) / m); const [r, c] = D.near((i + 0.5) / n, (j + 0.5) / m); const grp = luck(Math.floor(i / 3) + 3, Math.floor(j / 3) + 7); if (v * 0.36 + grp * 0.55 + luck(i, j) * 0.45 > 1.22 - 0.42 * L.o.sheer) on.set(`${i},${j}`, { i, j, v, r, c, x: P.x + (i + 0.5) * g, y: P.y + (j + 0.5) * h }); }
  const all = [...on.values()];
  // caminhos: retos na grade, com alguns quadrados vazios
  const roads = clamp(Math.round(L.o.rills), 0, 200);
  for (let i = 0; i < roads && all.length > 1; i++) { const a = all[Math.floor(luck(i, 3) * all.length)]; const dx = Math.round((luck(i, 4) - 0.5) * 7); const dy = Math.round((luck(i, 5) - 0.5) * 7); const [x, y] = [clamp(a.x + dx * g, P.x, P.x + P.w), clamp(a.y + dy * h, P.y, P.y + P.h)]; const c = tint(bgc, i % 3 ? sky : teal, 0.42); if (i % 5 === 0) line([[a.x, a.y], [x, y]], c, 0.8); else line([[a.x, a.y], [x, a.y], [x, y]], c, 1); if (i % 4 === 0) line([[x - g / 2, y - h / 2], [x + g / 2, y - h / 2], [x + g / 2, y + h / 2], [x - g / 2, y + h / 2], [x - g / 2, y - h / 2]], tint(bgc, teal, 0.75), 1.2); }
  for (const q of all) {
    const { x, y, v, r, c } = q; const z = Math.min(g, h) * 0.34 * L.o.thick * (0.75 + 0.5 * v); const id = q.i * 37 + q.j; const t = tell(L, D, r, c);
    if (v > 0.5 && luck(id, 2) < v * 0.3) { const kk = 16; L.push({ k: 'poly', p: Array.from({ length: kk }, (_, a) => { const R = z * (a % 2 ? 0.78 : 1.15 + 0.3 * luck(id, a)); return [x + Math.cos((a / kk) * TAU) * R, y + Math.sin((a / kk) * TAU) * R]; }), c: luck(id, 3) < 0.25 ? pale : rose, ...solid, ...t }); for (let a = 0; a < 5; a++) L.push({ k: 'dot', x: x + (luck(id, a + 30) - 0.5) * z, y: y + (luck(id, a + 40) - 0.5) * z, r: z * 0.08, c: tint(rose, bgc, 0.35), ...solid }); }
    else if (v * 0.6 + luck(id, 1) * 0.6 > 0.4) { const s = z * 0.86; L.push({ k: 'rect', x: x - s, y: y - s, w: s * 2, h: s * 2, c: tint(blue, bgc, 0.32), ...solid, ...t }); for (let a = 0; a < 9; a++) L.push({ k: 'rect', x: x - s + (a % 3) * s * 0.68, y: y - s + Math.floor(a / 3) * s * 0.68, w: s * 0.5, h: s * 0.5, c: luck(id, a) < 0.5 ? sky : tint(sky, '#ffffff', 0.5), ...solid }); const burst = luck(id, 6) < 0.55; for (let a = 0; a < (burst ? 14 : 18); a++) { const A = (a / 14) * TAU + luck(id, a) * 0.5; const R = z * (1.3 + 1.5 * luck(id, a + 9)) * (1 + 0.06 * Math.sin(T + id)); if (burst) line([[x + Math.cos(A) * z, y + Math.sin(A) * z], [x + Math.cos(A) * R, y + Math.sin(A) * R]], tint(sky, bgc, 0.25), 0.8); L.push({ k: 'dot', x: x + Math.cos(A) * R, y: y + Math.sin(A) * R, r: z * (0.05 + 0.08 * luck(id, a + 3)), c: luck(id, a) < 0.3 ? teal : sky, ...solid }); } }
    else { const cnt = 3 + Math.round(6 * luck(id, 8)); for (let a = 0; a < cnt; a++) { const [ox, oy] = [(luck(id, a + 50) - 0.5) * z * 2.3, (luck(id, a + 60) - 0.5) * z * 2.3]; const R = z * (0.16 + 0.2 * luck(id, a + 70)); line(ring(x + ox, y + oy, R, 0, TAU, 14), tint(teal, bgc, 0.2), 1); } L.push({ k: 'dot', x, y, r: z * 0.2, c: teal, ...solid, ...t }); }
    if (L.o.axis && luck(id, 12) < 0.7) { const s = Math.min(g * 0.2, h * 0.2); const side = luck(id, 13) < 0.5; k.text(side ? x + z * 1.5 : x, side ? y : y + z * 1.7, k.fit(`${String(D.cols[c] ?? '').slice(0, 3)} ${L.fmt(D.raw[r]?.[c] ?? 0)}`, g * 1.3, s, 500), { s, al: side ? 'l' : 'c', b: 'm', w: 500, c: tint(sky, '#ffffff', 0.55) }); }
  }
}

/** Núcleo no meio, esteira de ruído, painéis de pontos e cabos: tudo espelhado. */
export function coredeck(L) {
  const S = page(L, { most: 80 }); if (!S) return;
  const { D, P } = S; const u = Math.min(P.w, P.h); const z = u * 0.5 * L.o.zoom; const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2]; const w = L.u * L.o.weight; const T = (L.t || 0) * TAU; const n = size(L);
  const [gold, teal, blue, violet, ice] = [0, 1, 2, 3, 4].map((i) => hex(L, i)); const bg = ground(L); const wild = Array.from({ length: Math.max(1, n - 5) }, (_, i) => hex(L, 5 + i));
  const box = (x, y, a, b, c, m) => L.push({ k: 'rect', x: cx + x * z - (a * z) / 2, y: cy + y * z - (b * z) / 2, w: a * z, h: b * z, c, ...solid, ...m });
  const line = (p, c, q = 1, m) => L.push({ k: 'line', p: p.map(([x, y]) => [cx + x * z, cy + y * z]), c, w: w * q, flat: true, sharp: true, ...m });
  // raios tracejados
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26; line([[Math.cos(a) * 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 1.7, Math.sin(a) * 1.7]], tint(bg, ice, 0.4), 0.5, { dashed: true }); }
  // retícula dos lados: o ponto cresce com o número
  const nx = clamp(Math.round(L.o.bins), 0, 60); const ny = Math.round(nx * 0.95); const far = (P.w / 2 / z - 0.36);
  for (const s of [-1, 1]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const [fx, fy] = [(i + 0.5) / nx, (j + 0.5) / ny]; const v = D.at(fx, fy); const [r, c] = D.near(fx, fy); const q = (far / nx) * z * (0.1 + 0.78 * v * (1 - Math.abs(fy - 0.5) * 0.9)); if (q < 0.5) continue; const x = cx + s * (0.36 + fx * far) * z; const y = cy + (fy - 0.5) * 0.98 * z; if (v > 0.66) L.push({ k: 'line', p: [[x - q / 2, y - q / 2], [x + q / 2, y - q / 2], [x + q / 2, y + q / 2], [x - q / 2, y + q / 2], [x - q / 2, y - q / 2]], c: tint(ice, bg, 0.1), w: w * 0.6, flat: true, sharp: true, ...tell(L, D, r, c) }); else L.push({ k: 'rect', x: x - q / 2, y: y - q / 2, w: q, h: q, c: tint(ice, bg, 0.35), ...solid, ...tell(L, D, r, c) }); }
  // esteira de ruído colorido
  const bw = 0.3 * L.o.thick; const tick = Math.floor((L.t || 0) * 12); const cw = Math.max(3, Math.round(z * bw / Math.max(2, L.u * 1.1)));
  const noisy = (y0, y1) => { const X = { x: cx - (bw * z) / 2, y: y0, w: bw * z, h: y1 - y0 }; if (X.h < 2) return; const C = [gold, teal, blue, violet, ...wild].map(rgb); L.push({ k: 'field', ...X, px: cw, ramp: L.colors, fill: (d, W, H) => { for (let i = 0; i < W * H; i++) { const a = luck(i, 7 + tick); const q = C[Math.floor(luck(i, 3 + tick) * C.length)]; const e = 0.28 + 0.6 * a; for (let b = 0; b < 3; b++) d[i * 4 + b] = clamp(q[b] * e + 26, 0, 255); d[i * 4 + 3] = 255; } } }); };
  noisy(P.y, cy - 0.44 * z); noisy(cy + 0.44 * z, P.y + P.h);
  // corpo: placas, listras, janelas e as peças claras em curva
  for (const s of [-1, 1]) {
    for (const [y, b, a] of [[-0.47, 0.12, 0.56], [0.47, 0.12, 0.56], [0, 0.5, 0.52]]) { const m = 22; for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; box(s * (0.08 + t * (a - 0.16) * 0.5), y, ((a - 0.16) * 0.5) / m * 1.04, b, tint(s < 0 ? teal : t < 0.5 ? violet : blue, bg, 0.12 + 0.5 * ((i * 7) % 5) / 5)); } }
    const f = (t) => [s * mix(0.2, 0.6, t), 0]; void f;
    for (const e of [-1, 1]) for (let i = 0; i < 16; i++) { const t = i / 15; const y = e * (0.36 - 0.05 * t); line([[s * 0.16, y], [s * mix(0.4, 0.52, t), y], [s * mix(0.46, 0.56, t), y + e * 0.03 * t], [s * mix(0.5, 0.62, t), y + e * (0.1 + 0.03 * t)]], tint(ice, bg, 0.08 + 0.5 * Math.abs(t - 0.4)), 1.3); }
  }
  for (const [x, y, a, b] of [[-0.06, -0.4, 0.13, 0.24], [0.07, -0.4, 0.1, 0.24], [-0.06, 0.4, 0.13, 0.24], [0.07, 0.4, 0.1, 0.24], [-0.02, 0, 0.32, 0.42]]) { const m = 14; for (let i = 0; i < m; i++) box(x + ((i + 0.5) / m - 0.5) * a, y, (a / m) * 1.05, b, tint(gold, i % 3 === 0 ? '#ffffff' : bg, i % 3 === 0 ? 0.4 : 0.25 * ((i * 5) % 7) / 7)); }
  box(-0.012, 0, 0.022, 0.86, bg); box(0.115, 0, 0.16, 0.36, tint(bg, blue, 0.06));
  line([[0.035, -0.18], [0.195, -0.18], [0.195, 0.18], [0.035, 0.18], [0.035, -0.18]], ice, 0.9); for (let i = 0; i < 40; i++) L.push({ k: 'dot', x: cx + (0.05 + 0.13 * luck(i, 1)) * z, y: cy + (-0.16 + 0.32 * luck(i, 2)) * z, r: w * 0.35, c: tint(ice, bg, 0.4), ...solid });
  for (let i = 0; i < 18; i++) { const t = i / 17; line([[mix(-0.17, 0.02, t), -0.14], [mix(0.02, -0.16, t * 0.4), mix(0.05, 0.16, t)]], tint(ice, bg, 0.2 + 0.4 * t), 0.9); }
  // cabos: um por linha da tabela, abertos pela força do número
  const J = clamp(Math.round(L.o.rills), 0, 40);
  for (let i = 0; i < J; i++) { const v = D.get(i % D.R, Math.floor(i / D.R) % D.C) ?? 0; const s = i % 2 ? 1 : -1; const x0 = s * (0.03 + 0.05 * (i / Math.max(1, J))); const x1 = s * (0.08 + 0.42 * v * L.o.bend + 0.02 * Math.sin(T + i)); const c = wild.length > 1 || n > 5 ? wild[i % wild.length] : hex(L, i); for (const e of [-1, 1]) line(Array.from({ length: 26 }, (_, q) => { const t = q / 25; return [mix(x0, x1, t ** 2.2), e * mix(0.36, 0.98, t)]; }), c, 2, tell(L, D, i % D.R, Math.floor(i / D.R) % D.C)); }
}

/** Curva em nuvem de pontos em cima, leitura em código embaixo. */
export function bloomcurve(L) {
  const S = page(L, { most: 200 }); if (!S) return;
  const { D, P, k } = S; const ramp = run(L); const bg = ground(L); const mid = P.y + P.h * 0.53; const left = P.x + P.w * (L.o.axis ? 0.23 : 0.04); const N = clamp(Math.round(L.o.bins), 200, 60000); const T = (L.t || 0) * TAU; const X = { x: left, y: P.y, w: P.x + P.w - left, h: mid - P.y };
  const all = D.rows.map((_, r) => D.raw[r]?.reduce((a, q) => a + (+q || 0), 0) || 0); const top = Math.max(1e-9, ...all.map(Math.abs)); const sum = all.map((q) => Math.abs(q) / top).sort((a, b) => a - b);
  const curve = (t) => { const s = sum[Math.min(sum.length - 1, Math.floor(t * sum.length))] || 0; return mix(t, s, 0.12); };
  L.push({ k: 'field', ...X, px: 1100, ramp: L.colors, fill: (d, W, H) => {
    const B = rgb(bg); for (let i = 0; i < W * H; i++) { d[i * 4] = B[0]; d[i * 4 + 1] = B[1]; d[i * 4 + 2] = B[2]; d[i * 4 + 3] = 255; }
    const s = Math.max(1, Math.round((W / 560) * L.o.thick));
    for (let i = 0; i < N; i++) {
      const t = luck(i, 1); const q = luck(i, 2) ** (1.15 / Math.max(0.2, L.o.sheer)); const y = clamp(curve(t), 0, 1) ** 1.7;
      // a borda de dentro é firme, a de fora se desfaz
      const x = 0.02 + 0.42 * (1 - Math.exp(-y * 9 * L.o.bend)) + 0.06 * y + q * 0.36 * (0.5 + 0.5 * smooth(y * 4)) + (luck(i, 3) - 0.5) * 0.05 * q ** 2 + 0.004 * Math.sin(T + i);
      if (luck(i, 4) < smooth((q - 0.62) * 2.6) * 0.75) continue;
      const c = ramp(clamp(q * 1.02 + (luck(i, 5) - 0.5) * 0.16, 0, 1)); const lit = 0.72 + 0.4 * luck(i, 6); const [a, b] = [Math.round(x * W), Math.round((1 - y) * H * 0.985)];
      for (let f = 0; f < s; f++) for (let e = 0; e < s; e++) { const [xx, yy] = [a + e, b + f]; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const o = (yy * W + xx) * 4; for (let z = 0; z < 3; z++) d[o + z] = clamp(c[z] * lit, 0, 255); }
    } } });
  D.rows.forEach((_, r) => feel(L, D, X.x, X.y + (r / D.R) * X.h, X.w, X.h / D.R, r, 0));
  const w = L.u * 0.5; const soft = tint(bg, '#ffffff', 0.35);
  L.push({ k: 'line', p: [[P.x, mid], [P.x + P.w, mid]], c: css(ramp(1).map((q) => q * 0.7)), w: w * 1.4, flat: true, sharp: true });
  if (!L.o.axis) return;
  L.push({ k: 'line', p: [[left, P.y], [left, P.y + P.h]], c: soft, w, flat: true, sharp: true });
  // código: linhas com recuo, cada pedaço numa cor
  const rows = clamp(Math.round(L.o.rills), 4, 80); const lh = (P.y + P.h - mid) * 0.9 / rows; const s = lh * 0.82; let id = 0;
  for (let j = 0; j < rows; j++) { let x = left + P.w * 0.035 * (1 + Math.floor(luck(Math.floor(j / 3), 4) * 3)); const y = mid + P.h * 0.03 + (j + 0.5) * lh; const m = 2 + Math.floor(luck(j, 5) * 5); k.text(left + P.w * 0.012, y, String(j + 1), { s: s * 0.9, w: 400, al: 'l', b: 'm', c: soft }); for (let i = 0; i < m; i++) { const [r, c] = [id % D.R, (id * 3 + Math.floor(id / D.R)) % D.C]; id++; const t = `${D.rows[r]}.${D.cols[c] ?? ''}(${L.fmt(D.raw[r]?.[c] ?? 0)})`; const room = P.x + P.w * 0.97 - x; if (room < s * 5) break; const q = k.fit(t, room, s, 400); k.text(x, y, q, { s, w: 400, al: 'l', b: 'm', c: css(luck(id, 6) < 0.4 ? [190, 190, 190] : ramp(luck(id, 7))) }); x += q.length * s * 0.6 + s; } }
  // coluna da esquerda: a tabela em miniatura e as barras de cor
  const cw = left - P.x; const rr = Math.min(D.R, 14); const cc = Math.min(D.C, 6); const cs = Math.min(cw / (cc + 1) * 0.4, X.h * 0.7 / rr * 0.6);
  for (let r = 0; r < rr; r++) for (let c = 0; c < cc; c++) k.text(P.x + cw * (0.1 + (c + 0.3) * 0.84 / cc), P.y + X.h * (0.24 + 0.7 * r / rr), k.fit(L.fmt(D.raw[r]?.[c] ?? 0), cw / cc, cs, 500), { s: cs, w: 500, al: 'l', b: 'm', c: r % 4 === 2 && c > 2 ? css(ramp(0.6)) : tint(bg, '#ffffff', 0.7) });
  const m = 16; const bh = P.h * 0.32 / m; for (let i = 0; i < m; i++) { let x = P.x + cw * 0.14; for (let j = 0; j < 4; j++) { const v = D.get((i + j) % D.R, j % D.C) ?? 0; const a = cw * 0.24 * (0.25 + v); if (x + a > left - cw * 0.12) break; L.push({ k: 'rect', x, y: mid + P.h * 0.05 + i * bh, w: a, h: bh * (i > 10 ? 0.7 : 1.02), c: css(ramp(clamp(1 - i / m + (luck(i, j) - 0.5) * 0.35, 0, 1))), ...solid, ...tell(L, D, (i + j) % D.R, j % D.C) }); x += a; if (i > 10 && j) break; } }
}

/** Disco de metal no meio, riscos de luz e discos chapados em volta. */
export function orbitdeck(L) {
  const S = page(L, { most: 60 }); if (!S) return;
  const { D, P } = S; const u = Math.min(P.w, P.h); const R = u * 0.34 * L.o.zoom; const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2]; const bg = rgb(ground(L)); const T = (L.t || 0) * TAU; const w = L.u * 0.45 * L.o.weight;
  const [warm, ice, blue] = [0, 1, 2].map((i) => rgb(hex(L, i))); const G = 1.02 * R * 2.06; const lines = clamp(Math.round(L.o.levels), 0, 9);
  L.push({ k: 'field', ...P, px: 1300, ramp: L.colors, fill: (d, W, H) => {
    const q = glowSheet(bg).open(W, H); const s = W / P.w; const [X, Y] = [(cx - P.x) * s, (cy - P.y) * s]; const r0 = R * s; const g = G * s;
    // bolhas de vidro em malha, quase apagadas
    for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { const [a, b] = [X + i * g * 0.5, Y + j * g * 0.52]; const m = Math.round(g * 1.5); for (let e = 0; e < m; e++) { const f = (e / m) * TAU; const k1 = Math.max(0, Math.sin(f * 3 + i + j)) ** 3; q.dot(a + Math.cos(f) * g * 0.25, b + Math.sin(f) * g * 0.25, 0.8 * s ** 0.2, blue, (0.16 + 0.9 * k1) * 0.62 * L.o.glow); } }
    // franja: arcos miúdos em fileira
    for (const e of [-1, 1]) for (let i = 0; i < 260; i++) { const x = (i / 260) * W; const y = Y + e * r0 * (0.98 + 0.12 * luck(i, 1)); const c = D.at(i / 260, 0.5); const m = 5 + Math.round(16 * c); for (let f = 0; f < m; f++) q.dot(x + Math.cos(f / m * 4) * r0 * 0.035, y + Math.sin((f / m) * 4) * r0 * 0.05, 0.9, blue, 0.5 * L.o.glow); }
    // riscos de luz na horizontal, com nós acesos
    for (let l = 0; l < lines; l++) { const y = lines === 1 ? Y : H * (0.08 + 0.84 * l / (lines - 1)); for (let x = 0; x < W; x++) { const v = D.at(x / W, (l + 0.5) / lines); const p = Math.max(0, Math.sin((x / g) * TAU * 2 + l + T)) ** 14; const seg = luck(Math.floor(x / (g * 0.06)), l) < 0.8 ? 1 : 0.3; q.col(x, y, (0.0011 + 0.004 * p) * H, ice, (0.6 + 0.7 * v + p) * seg * L.o.glow); if (p > 0.3) q.col(x, y, 0.012 * H, blue, 0.32 * p * L.o.glow); } }
    q.close(d);
    // o disco: duas metades escovadas que fogem pro meio
    for (let y = Math.max(0, Math.floor(Y - r0)); y < Math.min(H, Y + r0); y++) for (let x = Math.max(0, Math.floor(X - r0)); x < Math.min(W, X + r0); x++) {
      const [a, b] = [(x - X) / r0, (y - Y) / r0]; const e = a * a + b * b; if (e > 1) continue; const side = Math.abs(a); const fan = b / (0.35 + side); const [vr] = [D.at(clamp(0.5 + a / 2, 0, 0.999), clamp(0.5 + fan / 2.6, 0, 0.999))];
      const brush = 0.12 * (luck(Math.floor((fan + 3) * 160), 5) - 0.5); let t = smooth(0.5 + 0.75 * Math.sin(fan * 2.1 + (a < 0 ? 2.4 : 0.4) + T * (a < 0 ? 1 : -1)) + 0.35 * (vr - 0.5) + (side - 0.45) * 0.9); let c = [0, 1, 2].map((z) => mix(warm[z], ice[z], t) * (0.74 + brush + 0.32 * smooth(side * 1.4)));
      if (side > 0.7) { const z = smooth((side - 0.7) * 5); c = c.map((v, i) => mix(v, bg[i] + 6 + 22 * (luck(Math.floor(a * 240), 9) ** 3), z * L.o.sheer)); }
      if (side < 0.022) c = bg; const eye = Math.hypot((side - 0.34) * 1.4, b); if (eye < 0.13) c = c.map((v) => v * (0.35 + 0.6 * smooth(eye * 7)));
      for (const z of [-1, 1]) { const top = z * b; const wd = 0.24 - 0.22 * smooth((1 - top) * 3.2); if (top > 0.62 && side < wd) c = [0, 1, 2].map((i) => bg[i] + 24 * (luck(Math.floor(b * 90), Math.floor(a * 30)) ** 2)); }
      const o = (y * W + x) * 4; const aa = smooth((1 - Math.sqrt(e)) * r0 * 0.7); for (let i = 0; i < 3; i++) d[o + i] = clamp(mix(d[o + i], c[i], aa), 0, 255);
    } } });
  // aro fino pontilhado
  L.push({ k: 'line', p: ring(cx, cy, R * 1.05, 0, TAU, 160), c: tint(ground(L), hex(L, 1), 0.6), w: w * 0.8, flat: true, dashed: true });
  // discos chapados: um por item, área pelo número
  const J = clamp(Math.round(L.o.pieces), 0, 24); const n = Math.max(1, size(L) - 3);
  for (let i = 0; i < J; i++) { const v = D.get(i % D.R, Math.floor(i / D.R) % D.C) ?? 0; const a = (i / J) * TAU - 1.45 + 0.1 * Math.sin(T + i); const r = R * (0.12 + 0.22 * Math.sqrt(v)) * L.o.thick; const [x, y] = [cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R * 1.12]; const c = hex(L, 3 + (i % n)); const m = tell(L, D, i % D.R, Math.floor(i / D.R) % D.C); if (i % 3 === 1) { const h = a + 0.8; const [ux, uy] = [Math.cos(h), Math.sin(h)]; const A = Array.from({ length: 41 }, (_, q) => { const t = q / 40; const g1 = t < 0.5 ? t * 2 : 2 - t * 2; const s = t < 0.5 ? 1 : -1; const lx = (g1 * 2 - 1) * r * 1.15; const ly = s * Math.sin(g1 * Math.PI) * r * 0.72; return [x + ux * lx - uy * ly, y + uy * lx + ux * ly]; }); L.push({ k: 'poly', p: A, c, ...solid, ...m }); } else L.push({ k: 'dot', x, y, r, c, ...solid, ...m }); }
}

/** Clarão com cada faísca medida: braço por item, comprimento pelo número. */
export function flarefield(L) {
  const S = page(L, { most: 80 }); if (!S) return;
  const { D, P, k } = S; const u = Math.min(P.w, P.h); const bg = rgb(ground(L)); const T = (L.t || 0) * TAU; const [red, gold, white] = [0, 1, 2].map((i) => rgb(hex(L, i))); const [cx, cy] = [P.x + P.w * 0.5, P.y + P.h * 0.3]; const J = clamp(Math.round(L.o.pieces), 0, 80); const arms = [];
  for (let i = 0; i < J; i++) { const [r, c] = [i % D.R, Math.floor(i / D.R) % D.C]; const v = D.get(r, c) ?? 0; const a = -Math.PI * 0.5 + (((i * 0.618) % 1) - 0.5) * TAU * 0.94; const reach = u * (0.14 + 0.44 * v) * L.o.zoom * (0.85 + 0.3 * luck(i, 2)); const l = u * (0.03 + 0.14 * v) * L.o.tall; const x0 = cx + Math.cos(a) * (reach - l); const y0 = cy + Math.sin(a) * (reach - l) + (reach / u) ** 2 * u * 0.24; arms.push({ i, r, c, v, x0, y0, x1: cx + Math.cos(a) * reach, y1: cy + Math.sin(a) * reach + (reach / u) ** 2 * u * 0.32 }); }
  const trunk = P.y + P.h * 0.97; const bend = (t) => cx + Math.sin(t * 2.6 + 0.4) * u * 0.05 * L.o.bend;
  L.push({ k: 'field', ...P, px: 1100, ramp: L.colors, fill: (d, W, H) => {
    const q = glowSheet(bg).open(W, H); const s = W / P.w; const X = (x) => (x - P.x) * s; const Y = (y) => (y - P.y) * s; const px = W / 900;
    q.dot(X(cx) + 0.03 * W, Y(cy) - 0.02 * H, Math.min(W, H) * 0.24 * L.o.blur, red, 0.75 * L.o.glow); q.dot(X(cx), Y(cy), Math.min(W, H) * 0.07 * L.o.blur, red.map((v) => v + 60), 0.8 * L.o.glow);
    for (const a of arms) { const m = 34; for (let e = 0; e < m; e++) { const t = e / m; const j = (luck(a.i * 91 + e, 4) - 0.5) * u * 0.012 * s; const lit = (0.6 + 0.9 * luck(a.i * 7 + e, 5)) * (0.4 + 0.7 * t) * L.o.glow; q.dot(X(mix(a.x0, a.x1, t)) + j, Y(mix(a.y0, a.y1, t)) + j * 0.6, px * (0.8 + 1.5 * luck(e, a.i)), t > 0.6 ? white : gold, lit); } q.dot(X(a.x1), Y(a.y1), px * 5, gold, 0.4 * L.o.glow); }
    for (let i = 0; i < 260; i++) { const a = luck(i, 11) * TAU; const r = u * (0.05 + 0.5 * luck(i, 12)) * s * L.o.zoom; q.dot(X(cx) + Math.cos(a) * r, Y(cy) + Math.sin(a) * r * 0.8 + (r / u / s) ** 2 * u * 0.2 * s, px * 0.8, white, 0.6 * luck(i, 13) * L.o.glow); }
    // tronco: fagulhas subindo
    for (let i = 0; i < 2600; i++) { const t = luck(i, 21); const v = D.at(luck(i, 23), t); const y = mix(cy, trunk, t); const wd = u * 0.02 * (0.5 + v) * L.o.thick; const x = bend(t) + (luck(i, 22) - 0.5) * wd * 2; const hot = 1 - Math.abs(luck(i, 22) - 0.5) * 1.6; if (luck(i, 24) < t * 0.45) continue; q.dot(X(x), Y(y), px * (0.9 + 2.6 * luck(i, 25) ** 4), hot > 0.72 ? white : gold, (0.35 + 0.9 * luck(i, 26)) * hot * L.o.glow); } q.close(d);
  } });
  const w = L.u * 0.6 * L.o.weight; const wh = hex(L, 2); const s = u * 0.0135; const frame = (x, y, a, b, m) => L.push({ k: 'line', p: [[x, y], [x + a, y], [x + a, y + b], [x, y + b], [x, y]], c: wh, w, flat: true, sharp: true, ...m }); const spots = [];
  arms.forEach((a) => { if (luck(a.i, 31) > L.o.sheer) return; const pad = u * 0.012; const [x, y] = [Math.min(a.x0, a.x1) - pad, Math.min(a.y0, a.y1) - pad]; const [bw, bh] = [Math.abs(a.x1 - a.x0) + pad * 2, Math.abs(a.y1 - a.y0) + pad * 2]; frame(x, y, bw, bh, tell(L, D, a.r, a.c)); spots.push([x + bw / 2, y + bh / 2]); if (L.o.axis) k.text(x, y - s * 0.75, k.fit(`${D.rows[a.r]} ${L.fmt(D.raw[a.r]?.[a.c] ?? 0)}`, u * 0.2, s, 500), { s, w: 500, al: 'l', b: 'm', c: wh }); });
  const m = clamp(Math.round(L.o.levels), 0, 24);
  for (let i = 0; i < m; i++) { const t = (i + 0.4) / m; const [r, c] = [i % D.R, (i + 1) % D.C]; const v = D.get(r, c) ?? 0; const b = u * (0.025 + 0.075 * v * luck(i, 41)) ; const a = u * (0.028 + 0.04 * v); const [x, y] = [bend(t) - a / 2 + (luck(i, 42) - 0.5) * u * 0.03, mix(cy, trunk, t) - b / 2]; frame(x, y, a, b, tell(L, D, r, c)); spots.push([x + a / 2, y + b / 2]); if (L.o.axis) k.text(x + (i % 2 ? a + s * 0.5 : -s * 0.5), y + s * 0.6, k.fit(L.fmt(D.raw[r]?.[c] ?? 0), u * 0.12, s, 500), { s, w: 500, al: i % 2 ? 'l' : 'r', b: 'm', c: wh }); }
  // arcos tracejados ligam uma medida na outra
  for (let i = 0; i < spots.length - 3; i += 2) { const [a, b] = [spots[i], spots[i + 3]]; const o = (luck(i, 51) - 0.5) * u * 0.34; L.push({ k: 'line', p: Array.from({ length: 28 }, (_, q) => { const t = q / 27; const h = Math.sin(t * Math.PI) * o; return [mix(a[0], b[0], t) + h, mix(a[1], b[1], t) + Math.abs(h) * 0.2]; }), c: tint(ground(L), wh, 0.7), w: w * 0.6, flat: true, dashed: true }); }
}

/** Rastro de pontos em curva: a densidade de cada trecho vem da tabela. */
export function swarmtrail(L) {
  const S = page(L, { most: 80 }); if (!S) return;
  const { D, P, k } = S; const u = Math.min(P.w, P.h); const bg = rgb(ground(L)); const T = (L.t || 0) * TAU; const N = clamp(Math.round(L.o.bins), 50, 12000); const [cx, cy] = [P.x + P.w * 0.52, P.y + P.h * 0.5];
  const path = (t) => { const a = mix(-1.5, 2.5 + 0.5 * L.o.bend, t) + 0.05 * Math.sin(T); const r = u * mix(0.33, 0.12, smooth(t)) * L.o.zoom; return [cx + Math.cos(a) * r * 1.05 - u * 0.05, cy + Math.sin(a) * r * 1.1 + u * 0.06 * t, a]; };
  const spots = [];
  L.push({ k: 'field', ...P, px: 1300, ramp: L.colors, fill: (d, W, H) => {
    const q = glowSheet(bg).open(W, H); const s = W / P.w; const px = W / 1300; const C = Array.from({ length: size(L) }, (_, i) => rgb(hex(L, i)));
    for (let i = 0; i < N; i++) { const t = luck(i, 1); const v = D.at(luck(i, 9), t); if (luck(i, 2) > 0.25 + v + 0.4 * smooth(t)) continue; const [x, y] = path(t); const far = luck(i, 3) ** 2.2; const sp = u * (0.02 + 0.055 * smooth(t) + 0.2 * far * smooth(t * 1.6 - 0.2)) * L.o.sheer; const a = luck(i, 4) * TAU; const [X, Y] = [(x + Math.cos(a) * sp * luck(i, 5) - P.x) * s, (y + Math.sin(a) * sp * luck(i, 5) * 0.85 - P.y) * s]; const near = 1 - luck(i, 5) * (0.35 + 0.65 * far); const r = px * (0.9 + 5.4 * luck(i, 6) ** 5 * near) * L.o.thick; const c = near > 0.55 && luck(i, 7) < 0.6 ? C[0] : C[1 + Math.floor(luck(i, 8) * Math.max(1, C.length - 1))] || C[0]; q.dot(X, Y, r, c, (0.35 + 0.8 * near) * L.o.glow); if (r > px * 4) q.dot(X, Y, r * 2.4, C[1] || C[0], 0.12 * L.o.glow); } q.close(d);
  } });
  D.rows.forEach((_, r) => { const [x, y] = path((r + 0.5) / D.R); feel(L, D, x - u * 0.04, y - u * 0.04, u * 0.08, u * 0.08, r, 0); });
  const w = L.u * 0.5 * L.o.weight; const wh = hex(L, 0); const dim = tint(ground(L), wh, 0.6); const J = clamp(Math.round(L.o.pieces), 0, 40); const s = u * 0.013;
  for (let i = 0; i < J; i++) { const [r, c] = [i % D.R, Math.floor(i / D.R) % D.C]; const v = D.get(r, c) ?? 0; const p = path(luck(i, 21)); const e = [P.x + P.w * (0.05 + 0.9 * luck(i, 22)), P.y + P.h * (i % 3 ? 0.04 + 0.2 * luck(i, 23) : 0.76 + 0.2 * luck(i, 23))]; L.push({ k: 'line', p: [[p[0], p[1]], e], c: dim, w: w * 0.8, flat: true, dashed: i % 2 === 0, sharp: true }); L.push({ k: 'dot', x: e[0], y: e[1], r: L.u * 0.9, c: wh, ...solid, ...tell(L, D, r, c) });
    if (i % 2 === 0) { const a = u * (0.025 + 0.06 * v); const b = a * (luck(i, 24) < 0.4 ? 2.8 : 0.45); const [x, y] = [e[0] - a / 2, e[1] - b / 2]; const m = 7; for (let j = 0; j < m; j++) L.push({ k: 'rect', x, y: y + (j / m) * b, w: a, h: b / m + 0.5, c: tint(ground(L), hex(L, 1 + (i % Math.max(1, size(L) - 1))), 0.15 + 0.6 * luck(i, j + 30)), ...solid, ...tell(L, D, r, c) }); }
    if (L.o.axis) k.text(e[0] + s, e[1] + s * 1.3, k.fit(`${D.rows[r]} ${L.fmt(D.raw[r]?.[c] ?? 0)}`, P.x + P.w - e[0] - s, s, 500), { s, w: 500, al: 'l', b: 'm', c: wh }); }
}

/** Teia dentro do círculo, nomes no aro e barras pra fora. */
export function netdial(L) {
  const S = page(L, { most: 400 }); if (!S) return;
  const { D, P, k } = S; const foot = L.o.axis ? P.h * 0.2 : 0; const H = P.h - foot; const u = Math.min(P.w, H); const R = u * 0.62 * L.o.zoom; const [cx, cy] = [P.x + P.w * 0.5 - R * 0.36 * L.o.lean, P.y + H * 0.52]; const w = L.u * 0.3 * L.o.weight; const T = (L.t || 0) * TAU; const ink = hex(L, 0); const bg = ground(L); const A = { x: P.x, y: P.y, w: P.w, h: H }; const inA = ([x, y]) => x >= A.x && x <= A.x + A.w && y >= A.y && y <= A.y + A.h; const n = D.R * D.C;
  const cut = (a, b) => { let [t0, t1] = [0, 1]; const dx = b[0] - a[0]; const dy = b[1] - a[1]; for (const [p, q] of [[-dx, a[0] - A.x], [dx, A.x + A.w - a[0]], [-dy, a[1] - A.y], [dy, A.y + A.h - a[1]]]) { if (p === 0) { if (q < 0) return null; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } } return t0 < t1 ? [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]] : null; };
  const line = (a, b, c, q = 1, m) => { const p = cut(a, b); if (p) L.push({ k: 'line', p, c, w: w * q, flat: true, sharp: true, ...m }); }; const at = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  // teia: cada fio liga dois números parecidos
  const web = clamp(Math.round(L.o.rills), 0, 1600);
  for (let i = 0; i < web; i++) { const id = Math.floor(luck(i, 1) * n); const [r, c] = [id % D.R, Math.floor(id / D.R)]; const v = D.get(r, c) ?? 0; const hub = at(R * (0.2 + 0.6 * luck(id, 2)), (id / n) * TAU + T * 0.04); const a = (id / n) * TAU + (luck(i, 3) - 0.5) * (1 + 4 * v); const b = i % 3 ? at(R * 0.96 * Math.sqrt(luck(i, 4)), a) : at(R * 0.97, a); line(hub, b, tint(hex(L, i % 5 ? 0 : id), bg, 0.05 + 0.5 * luck(i, 5)), 0.7 + (luck(i, 6) < 0.03 ? 3 : 0), i < n ? tell(L, D, r, c) : undefined); }
  const blob = clamp(Math.round(L.o.pieces), 0, 20); for (let i = 0; i < blob; i++) { const [x, y] = at(R * (0.3 + 0.6 * luck(i, 11)), luck(i, 12) * TAU); const h = luck(i, 13) * TAU + T * 0.1; const z = R * (0.05 + 0.07 * luck(i, 14)); for (let j = 0; j < 26; j++) { const t = j / 25 - 0.5; const [px, py] = [x + Math.cos(h) * z * t * 2, y + Math.sin(h) * z * t * 2]; const e = z * 0.24 * (1 - 4 * t * t) * (0.5 + luck(i, j + 20)); line([px - Math.sin(h) * e, py + Math.cos(h) * e], [px + Math.sin(h) * e, py - Math.cos(h) * e], ink, 2.2); } }
  // aro com os nomes
  const [r1, r2] = [R, R * 1.15]; for (const r of [r1, r2]) { let p = []; for (const q of ring(cx, cy, r, 0, TAU, 220)) { if (inA(q)) p.push(q); else { if (p.length > 1) L.push({ k: 'line', p, c: ink, w: w * 2, flat: true }); p = []; } } if (p.length > 1) L.push({ k: 'line', p, c: ink, w: w * 2, flat: true }); }
  const bars = clamp(Math.round(L.o.bins), 0, 720); for (let i = 0; i < bars; i++) { const t = i / bars; const id = Math.floor(t * n); const v = D.get(id % D.R, Math.floor(id / D.R)) ?? 0; const a = t * TAU; const g = clamp(v * 0.75 + 0.35 * luck(i, 31) - 0.1, 0, 1); const l = r2 * (1.03 + (0.1 + 0.9 * v) * 0.75 * L.o.tall * (0.7 + 0.5 * luck(i, 32))); line(at(r2 * 1.02, a), at(l, a), tint(bg, hex(L, i % 5 ? 0 : id), 0.16 + 0.84 * g ** 1.2), (TAU * r2 / bars / w) * 0.72, tell(L, D, id % D.R, Math.floor(id / D.R))); }
  if (!L.o.axis) return;
  const s = R * 0.026; const m = Math.min(110, Math.max(24, n)); for (let i = 0; i < m; i++) { const a = (i / m) * TAU; const p = at((r1 + r2) / 2, a); if (!inA(p)) continue; const [r, c] = [i % D.R, Math.floor(i / D.R) % D.C]; const flip = Math.cos(a) < 0; k.text(p[0], p[1], k.fit(`${D.rows[r]} ${L.fmt(D.raw[r]?.[c] ?? 0)}`, (r2 - r1) * 0.92, s, 600), { s, w: 600, al: 'c', b: 'm', c: ink, rot: flip ? a + Math.PI : a }); line(at(r1, a + Math.PI / m), at(r2, a + Math.PI / m), tint(ink, bg, 0.5), 0.8); }
  // rodapé: a tabela com código de barras
  const y0 = P.y + H + foot * 0.08; const cols = 5; const cw = P.w / cols; const fs = foot * 0.062; for (let c = 0; c < cols; c++) { const x = P.x + c * cw + cw * 0.05; k.text(x, y0 + fs, k.fit(String(D.cols[c % D.C] ?? ''), cw * 0.85, fs * 1.6, 700), { s: fs * 1.6, w: 700, al: 'l', b: 'm', c: ink }); for (let r = 0; r < 8; r++) { const v = D.get((r + c * 3) % D.R, c % D.C) ?? 0; const y = y0 + fs * (3.3 + r * 1.55); if (c >= 3 && r < 5) { if (r === 0) for (let j = 0; j < 46; j++) if (luck(j + c * 50, 41) < 0.35 + 0.4 * (D.get(j % D.R, c % D.C) ?? 0)) L.push({ k: 'rect', x: x + (j / 46) * cw * 0.84, y: y - fs * 0.6, w: (cw * 0.84 / 46) * 0.8, h: fs * 6.6, c: ink, ...solid, ...tell(L, D, j % D.R, c % D.C) }); continue; } k.text(x, y, k.fit(`${D.rows[(r + c * 3) % D.R]} ${L.fmt(D.raw[(r + c * 3) % D.R]?.[c % D.C] ?? 0)}`, cw * 0.62, fs, 500), { s: fs, w: 500, al: 'l', b: 'm', c: ink }); L.push({ k: 'rect', x: x + cw * 0.66, y: y - fs * 0.3, w: cw * 0.22 * v, h: fs * 0.6, c: tint(ink, bg, 0.3), ...solid }); } }
}
