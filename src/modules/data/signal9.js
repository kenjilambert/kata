// Cartazes de dado, terceira parte: listra fina em blocos e leques, painel de voo
// só no contorno e a semana em pontos. Tudo sai da tabela.
import { tell } from './art.js';
import { wait } from './layouts.js';
import { TAU, clamp, mix, luck, wave, quad } from './signal.js';
import { hex, full, tint, rough, scale, whole } from './signal7.js';
import { page } from './signal8.js';

const solid = { solid: true };

// ---- listra fina: cada bloco é uma casa da tabela; o valor diz quanto a segunda cor aparece ------------------------------------------
export function stripefield(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const plan = Math.round(L.o.plan) % 3; // 0 blocos e leque, 1 cartaz com respiro, 2 arco
  const C = clamp(Math.round(L.o.levels), 1, 24);
  const N = clamp(Math.round(L.o.rills), 4, 90);
  const inks = L.palette?.length ? L.palette : ['#ffffff'];
  const pick = (a) => inks[Math.floor(clamp(a, 0, 0.9999) * inks.length)];
  const lap = 0.4 * L.u;
  const tipAt = (u, v) => tell(L, D, ...D.near(clamp(u, 0, 0.999), clamp(v, 0, 0.999)));
  // listras de um bloco: fundo de uma cor, fios de outra e às vezes uma faixa larga
  const threads = (id, v, seed) => { const out = []; const base = pick(luck(id, seed)); const second = pick(luck(id, seed + 1)); const third = pick(luck(id, seed + 2)); const kind = luck(id, seed + 3); let at = 0; for (let i = 0; at < 1; i++) { const w = (kind < 0.3 ? 0.4 + 2.6 * luck(i, id + 7) ** 3 : 0.35 + 1.3 * luck(i, id + 7)) / N; const on = luck(i * 3, id + 11) < 0.12 + 0.72 * v; if (on) out.push([at, Math.min(1, at + w), luck(i, id + 17) < 0.78 ? second : third]); at += w * (1 + 0.5 * luck(i, id + 23)); } return { base, out }; };
  const block = (x, y, w, h, id, u, v2) => {
    const v = clamp((D.at(u, v2) ?? 0) + 0.03 * wave(L, luck(id, 4)), 0, 1);
    const lie = luck(id, 5) < 0.62;
    const { base, out } = threads(id, v, 31);
    const o = 0.6 * u; const tip = tipAt(u, v2);
    L.push({ k: 'rect', x, y, w: w + lap, h: h + lap, c: base, ...solid, o, tip });
    for (const [a, b, c] of out) L.push(lie ? { k: 'rect', x, y: y + a * h, w: w + lap, h: Math.max(0.5, (b - a) * h), c, ...solid, from: 'l', o, tip } : { k: 'rect', x: x + a * w, y, w: Math.max(0.5, (b - a) * w), h: h + lap, c, ...solid, from: 't', o, tip });
  };
  const clip = (p) => p.map(([x, y]) => [clamp(x, P.x, P.x + P.w), clamp(y, P.y, P.y + P.h)]);
  const wedge = (cx, cy, r0, r1, a0, a1, id, u, v2, many, up = 1) => {
    const v = clamp(D.at(clamp(u, 0, 0.999), clamp(v2, 0, 0.999)) ?? 0, 0, 1);
    const { base, out } = threads(id, v, 61);
    const p = (r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * up];
    const o = 0.3 + 0.5 * v2; const tip = tipAt(u, v2);
    const inside = [p(r0, a0), p(r0, a1), p(r1, a0), p(r1, a1)].some(([x, y]) => x > P.x && x < P.x + P.w && y > P.y && y < P.y + P.h);
    if (!inside) return;
    quad(L, clip([p(r0, a0), p(r0, a1), p(r1, a1 + 0.002), p(r1, a0)]), base, { ...solid, o, tip });
    const skip = Math.max(1, Math.round(out.length / many));
    out.forEach(([a, b, c], i) => { if (i % skip) return; const e = Math.min(1, a + (b - a) * Math.min(3, skip)); quad(L, clip([p(r0, mix(a0, a1, a)), p(r0, mix(a0, a1, e)), p(r1, mix(a0, a1, e)), p(r1, mix(a0, a1, a))]), c, { ...solid, o, tip }); });
  };
  let id = 0;
  if (plan === 2) {
    // arco: anéis de fatias saindo de uma porta no pé
    const [cx, cy] = [P.x + P.w / 2, P.y + P.h * 0.86];
    const door = P.w * 0.105;
    const far = Math.hypot(P.w * 0.62, P.h * 0.98);
    const R = 11; const M = Math.max(8, C * 5);
    L.push({ k: 'rect', x: P.x, y: P.y, w: P.w, h: P.h, c: inks[0], ...solid });
    for (let r = R - 1; r >= 0; r--) { const r0 = door * 1.15 * (far / (door * 1.15)) ** (r / R); const r1 = door * 1.15 * (far / (door * 1.15)) ** ((r + 1) / R); for (let i = 0; i < M; i++) { const [a0, a1] = [Math.PI * (1 + i / M), Math.PI * (1 + (i + 1) / M)]; id = r * 97 + i; if (luck(id, 3) < 0.42) quad(L, clip([[a0, r0], [a1, r0], [a1 + 0.003, r1], [a0, r1]].map(([a, q]) => [cx + Math.cos(a) * q, cy + Math.sin(a) * q * 1.12])), pick(luck(id, 5)), { ...solid, o: r / R, tip: tipAt((i + 0.5) / M, (r + 0.5) / R) }); else wedge(cx, cy, r0, r1, a0, a1, id, (i + 0.5) / M, (r + 0.5) / R, 5, 1.12); } }
    // o chão repete as cores em blocos
    const M2 = C * 3; for (let i = 0; i < M2; i++) block(P.x + (i / M2) * P.w, cy, P.w / M2, P.y + P.h - cy, i + 900, (i + 0.5) / M2, 0.98);
    L.push({ k: 'poly', p: [[cx - door, P.y + P.h], ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI + (i / 24) * Math.PI; return [cx + Math.cos(a) * door, cy + Math.sin(a) * door * 1.12]; }), [cx + door, P.y + P.h]], c: L.ground, ...solid });
  } else if (plan === 1) {
    // cartaz: colunas de altura livre, cada uma um campo liso com um feixe de listras no lugar do valor
    const top = P.h * 0.68;
    const w = P.w / C;
    L.push({ k: 'rect', x: P.x, y: P.y, w: P.w, h: P.h, c: L.ground, ...solid });
    let x = P.x;
    const wide = Array.from({ length: C }, (_, c) => 0.6 + 1.1 * luck(c, 2)); const sum = wide.reduce((a, b) => a + b, 0);
    for (let c = 0; c < C; c++) { const cw = (wide[c] / sum) * P.w; const v = D.at((c + 0.5) / C, 0.5) ?? 0; const bare = c % 3 === 1; const y0 = P.y + (luck(c, 6) < 0.4 ? top * 0.34 * luck(c, 7) : 0); const base = bare ? L.ground : pick(luck(c, 8)); L.push({ k: 'rect', x, y: y0, w: cw + lap, h: P.y + top - y0, c: base, ...solid, from: 't', o: c / C, tip: tipAt((c + 0.5) / C, 0.5) }); for (let g = 0; g < 3; g++) { const vv = D.at((c + 0.5) / C, (g + 0.5) / 3) ?? v; const h = top * (0.07 + 0.2 * vv); const y = clamp(P.y + top * (0.16 + 0.7 * vv + 0.18 * (g - 1)), y0, P.y + top - h); const { out } = threads(c * 5 + g, vv, 91); const sidew = luck(c, g + 12) < 0.7 ? cw : cw * 0.45; L.push({ k: 'rect', x, y, w: sidew, h, c: pick(luck(c, g + 40)), ...solid, from: 'l', o: c / C, tip: tipAt((c + 0.5) / C, (g + 0.5) / 3) }); if (luck(c, g + 21) < 0.25) out.forEach(([a, b, cc]) => L.push({ k: 'rect', x: x + a * sidew, y, w: (b - a) * sidew, h: h * 1.8 > P.y + top - y ? P.y + top - y : h * 1.8, c: cc, ...solid, from: 't', o: c / C, tip: tipAt((c + 0.5) / C, (g + 0.5) / 3) })); else out.forEach(([a, b, cc]) => L.push({ k: 'rect', x, y: y + a * h, w: sidew, h: Math.max(0.5, (b - a) * h), c: cc, ...solid, from: 'l', o: c / C, tip: tipAt((c + 0.5) / C, (g + 0.5) / 3) })); } x += cw; }
    // o leque solto no pé, uma fatia por coluna
    const [cx, cy] = [P.x + P.w * 0.54, P.y + top]; const M = C * 2; const far = P.h * 0.4;
    for (let i = 0; i < M; i++) { const u = (i + 0.5) / M; const v = D.at(u, 0.9) ?? 0; const [a0, a1] = [Math.PI * (0.02 + 0.8 * (i / M)), Math.PI * (0.02 + 0.8 * ((i + 1) / M))]; wedge(cx, cy, far * (luck(i, 8) < 0.25 ? 0.5 : 0.2), far * (0.62 + 0.42 * v), a0, a1, i + 500, u, 0.9, 40); }
  } else {
    const s = P.w / C; const R = Math.max(1, Math.round((P.h * 0.6) / s)); const h = (P.h * 0.6) / R;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) block(P.x + c * s, P.y + r * h, s, h, id++, (c + 0.5) / C, (r + 0.5) / R);
    const [cx, cy] = [P.x + P.w / 2, P.y + P.h * 0.6]; const M = Math.max(4, C * 2); const far = Math.hypot(P.w * 0.5, P.h * 0.4);
    L.push({ k: 'rect', x: P.x, y: cy, w: P.w, h: P.h * 0.4, c: inks[0], ...solid });
    for (let r = 2; r >= 0; r--) for (let i = 0; i < M; i++) wedge(cx, cy, far * [0, 0.34, 0.64][r], far * [0.34, 0.64, 1][r], (Math.PI * i) / M, (Math.PI * (i + 1)) / M, 700 + r * 50 + i, (i + 0.5) / M, 0.7 + r * 0.1, 34);
  }
  if (L.o.axis) for (let c = 0; c < Math.min(C, 8); c++) { const T = k.T * 0.8; const [, cc] = D.near((c + 0.5) / C, 0.1); const t = String(D.cols[cc] || ''); if (!t) continue; const x = P.x + (c / C) * P.w + T * 0.4; k.text(x, P.y + T * 1.4, k.fit(t, P.w / C - T, T, 700), { s: T, w: 700, c: '#ffffff', plate: true }); }
}

// ---- painel de voo: instrumentos só no contorno, espelhados; cada um mede uma casa da tabela --------------------------------------------
export function flightdeck(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const s = Math.min(P.w, P.h * 0.78) * L.o.tall;
  const [ox, oy] = [P.x + P.w / 2, P.y + P.h / 2];
  const w = 1.15 * L.u * L.o.weight;
  const [warm, cold, pale, sun] = [0, 1, 2, 3].map((i) => hex(L, i));
  let id = 0;
  const val = (i) => D.at(luck(i, 3), luck(i, 5)) ?? 0;
  const put = (x, y, z, kind, c, wide = 1) => {
    const i = id++;
    const v = clamp(val(i) + 0.03 * wave(L, luck(i, 7)), 0, 1);
    const [cx, cy, r] = [ox + x * s, oy + y * s, (z * s) / 2];
    const tip = tell(L, D, ...D.near(luck(i, 3), luck(i, 5)));
    const more = { o: 0.7 * Math.hypot(x, y), tip };
    const ln = (p, m = 1, col = c) => L.push({ k: 'line', flat: true, p, w: w * m, c: col, ...solid, ...more });
    const box = (a, b, g, h, m = 1, col = c) => ln([[a, b], [a + g, b], [a + g, b + h], [a, b + h], [a, b]], m, col);
    const ring = (q, m = 1, col = c) => L.push({ k: 'arc', x: cx, y: cy, r0: q - (w * m) / 2, r1: q + (w * m) / 2, a0: 0, a1: TAU, c: col, ...solid, ...more });
    const hand = (q, m = 1, col = c) => { const a = -TAU * 0.375 + v * TAU * 0.75; ln([[cx, cy], [cx + Math.sin(a) * q, cy - Math.cos(a) * q]], m, col); };
    const g = r * wide;
    if (kind === 'screen') { L.push({ k: 'rect', x: cx - g, y: cy - r, w: g * 2, h: r * 2, c, ...solid, ...more }); for (let a = 0; a < 40; a++) { const t = (a / 40) * TAU; const q = r * 0.78; ln([[cx + Math.cos(t) * q, cy + Math.sin(t) * q], [cx + Math.cos(t) * q * 0.93, cy + Math.sin(t) * q * 0.93]], 0.8, tint(c, '#ffffff', 0.55)); } ring(r * 0.55, 0.8, tint(c, '#ffffff', 0.5)); hand(r * 0.72, 1, tint(c, '#ffffff', 0.7)); ln([[cx - g * 0.9, cy], [cx + g * 0.9, cy]], 0.6, tint(c, '#ffffff', 0.4)); }
    else if (kind === 'frame') { box(cx - g, cy - r, g * 2, r * 2); for (let a = 0; a <= 12; a++) for (const [p, q] of [[[cx - g + (a / 12) * g * 2, cy - r], [0, -r * 0.09]], [[cx - g + (a / 12) * g * 2, cy + r], [0, r * 0.09]], [[cx - g, cy - r + (a / 12) * r * 2], [-r * 0.09, 0]], [[cx + g, cy - r + (a / 12) * r * 2], [r * 0.09, 0]]]) ln([p, [p[0] + q[0], p[1] + q[1]]], 0.8); if (i % 2) { ring(r * 0.56); ring(r * 0.36, 0.7); ln([[cx - g * 0.8, cy], [cx + g * 0.8, cy]], 0.7); ln([[cx, cy - r * 0.8], [cx, cy + r * 0.8]], 0.7); hand(r * 0.56, 1.6); } else { const N = 5; const p = Array.from({ length: N * 2 + 1 }, (_, a) => [cx - g * 0.8 + (a / (N * 2)) * g * 1.6, cy + r * 0.6 - r * 1.2 * (D.at(a / (N * 2), luck(i, 9)) ?? 0) * (a % 2 ? 1 : 0.35)]); ln(p, 1.2); for (const [a, b] of p) box(a - r * 0.03, b - r * 0.03, r * 0.06, r * 0.06, 0.8); } }
    else if (kind === 'dial') { ring(r * 0.92); for (let a = 0; a <= 10; a++) { const t = -TAU * 0.375 + (a / 10) * TAU * 0.75; ln([[cx + Math.sin(t) * r * 0.9, cy - Math.cos(t) * r * 0.9], [cx + Math.sin(t) * r * 0.72, cy - Math.cos(t) * r * 0.72]], 0.8); } hand(r * 0.68, 1.5); L.push({ k: 'dot', x: cx, y: cy, r: r * 0.1, c, ...solid, ...more }); }
    else if (kind === 'globe') { ring(r * 0.94); for (let a = 1; a < 6; a++) { const q = (a / 6) * 2 - 1; const h = Math.sqrt(1 - q * q) * r * 0.94; ln([[cx - h, cy + q * r * 0.94], [cx + h, cy + q * r * 0.94]], 0.7); ln([[cx + q * r * 0.94, cy - h], [cx + q * r * 0.94, cy + h]], 0.7); } ln([[cx - r * 1.12, cy], [cx + r * 1.12, cy]], 0.8); ln([[cx, cy - r * 1.12], [cx, cy + r * 1.12]], 0.8); }
    else if (kind === 'keys') { const [A, B] = [Math.round(5 * wide), 4]; for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const [q, h] = [(g * 2) / A, (r * 2) / B]; const on = luck(a + i, b) < v * 0.45; const [X, Y] = [cx - g + (a + 0.14) * q, cy - r + (b + 0.14) * h]; if (on) L.push({ k: 'rect', x: X, y: Y, w: q * 0.72, h: h * 0.72, c, ...solid, ...more }); else box(X, Y, q * 0.72, h * 0.72, 0.8); } }
    else if (kind === 'hazard') { const M = Math.round(7 * wide); for (let a = 0; a < M; a++) { const q = (g * 2) / M; const X = cx - g + a * q; quad(L, [[X, cy + r], [X + q * 0.5, cy + r], [X + q, cy - r], [X + q * 0.5, cy - r]], c, { ...solid, ...more }); } box(cx - g, cy - r, g * 2, r * 2, 0.7); }
    else if (kind === 'marks') { const M = Math.round(6 * wide); for (let a = 0; a < M; a++) { const X = cx - g + ((a + 0.5) / M) * g * 2; const on = a / M < v; ln([[X, cy - r * (on ? 1 : 0.5)], [X, cy + r * (on ? 1 : 0.5)]], on ? 1.6 : 0.8); } }
    else if (kind === 'bugs') { const M = Math.round(5 * wide); for (let a = 0; a < M; a++) { const X = cx - g + ((a + 0.5) / M) * g * 2; const q = r * 0.42; L.push({ k: 'arc', x: X, y: cy, r0: q - w / 2, r1: q + w / 2, a0: 0, a1: TAU, c, ...solid, ...more }); ln([[X, cy - q], [X, cy - r]], 1); if (a / M < v) L.push({ k: 'dot', x: X, y: cy, r: q * 0.5, c, ...solid, ...more }); } }
    else if (kind === 'arc') { for (let q = 0; q < 3; q++) { const rr = r * (0.55 + q * 0.2); L.push({ k: 'arc', x: cx, y: cy, r0: rr - w / 2, r1: rr + w / 2, a0: -TAU * 0.21, a1: TAU * 0.21, c, ...solid, ...more }); } for (let a = 0; a <= 14; a++) { const t = -TAU * 0.21 + (a / 14) * TAU * 0.42; ln([[cx + Math.sin(t) * r, cy - Math.cos(t) * r], [cx + Math.sin(t) * r * 1.1, cy - Math.cos(t) * r * 1.1]], 0.8); } hand(r * 0.55, 1.4); }
  };
  const pair = (x, y, z, kind, c, wide) => { put(-x, y, z, kind, c, wide); put(x, y, z, kind, c, wide); };
  // de cima pra baixo, sempre dos dois lados
  put(0, -0.5, 0.17, 'arc', warm); pair(0.16, -0.41, 0.022, 'marks', cold, 1.2);
  pair(0.2, -0.27, 0.03, 'hazard', warm, 1.9); pair(0.29, -0.245, 0.026, 'bugs', pale, 1.8); put(0, -0.29, 0.03, 'bugs', warm, 2.6);
  put(0, -0.185, 0.13, 'keys', warm, 1.15); put(0, -0.085, 0.045, 'bugs', pale, 2.6);
  pair(0.29, -0.13, 0.19, 'frame', warm, 1.12);
  pair(0.44, -0.2, 0.035, 'dial', pale); pair(0.44, -0.14, 0.04, 'keys', pale, 0.7); pair(0.45, -0.07, 0.05, 'hazard', sun, 0.7); pair(0.455, 0, 0.05, 'marks', pale, 0.9);
  put(-0.22, 0.045, 0.06, 'keys', warm, 1.7); put(0.17, 0.06, 0.07, 'dial', cold); put(0.31, 0.07, 0.11, 'globe', warm); put(-0.35, 0.05, 0.035, 'marks', pale, 1.4);
  put(0, 0.09, 0.2, 'screen', cold); put(-0.22, 0.12, 0.022, 'marks', pale, 5); put(-0.3, 0.17, 0.03, 'bugs', pale, 3);
  pair(0.16, 0.185, 0.066, 'dial', pale); put(0.245, 0.185, 0.066, 'dial', pale); put(0.33, 0.185, 0.066, 'dial', pale); pair(0.45, 0.13, 0.035, 'bugs', pale, 1.1);
  put(-0.055, 0.27, 0.035, 'hazard', sun, 2.2); put(0.09, 0.265, 0.04, 'keys', sun, 1.1);
  put(-0.05, 0.39, 0.16, 'frame', pale, 0.72); put(0.075, 0.345, 0.075, 'dial', pale); put(0.075, 0.435, 0.075, 'dial', pale); put(0.01, 0.5, 0.02, 'marks', pale, 5);
  if (L.o.axis) { const T = k.T * 0.6; for (let i = 0; i < 4; i++) { const t = String(D.rows[i] || ''); if (t) k.text(ox + (i % 2 ? 0.2 : -0.2) * s, oy + (i < 2 ? -0.35 : 0.3) * s, k.fit(t, s * 0.24, T, 500), { s: T, w: 500, al: 'c', c: pale }); } }
}

