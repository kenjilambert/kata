// Instrumentos: mostradores de linha fina, cada um lendo a tabela. Servem sozinhos,
// como gráfico, ou somados num painel que a pessoa monta em cima de qualquer peça.
import { DIALS } from './dials.js';
import { TAU, clamp, mix, luck, wave } from './signal.js';
import { wait } from './layouts.js';
import { hex, tint } from './signal7.js';

const solid = { solid: true };
/** A tabela pronta pra medir: cada coluna na própria escala. */
function readings(L) {
  if (L.readings) return L.readings;
  const f = L.frame({ keep: true });
  const S = f.series.filter((s) => s.vals.some((x) => Number.isFinite(x)));
  if (!S.length || !f.names.length) return null;
  const ends = S.map((s) => { let [a, b] = [Infinity, -Infinity]; for (const x of s.vals) if (Number.isFinite(x)) (a = Math.min(a, x), b = Math.max(b, x)); return [Math.min(0, a), b === Math.min(0, a) ? b + 1 : b]; });
  // colunas da mesma medida dividem a mesma escala; senão a primeira linha marca tudo cheio ou tudo vazio
  const tops = ends.map((e) => e[1]).filter((x) => x > 0);
  if (tops.length > 1 && Math.max(...tops) < Math.min(...tops) * 40) { const all = [Math.min(...ends.map((e) => e[0])), Math.max(...tops)]; ends.forEach((_, i) => (ends[i] = all)); }
  const nm = (i) => String(f.dated ? L.day(f.names[i]) : f.names[i] ?? '');
  const one = (r, c) => { const [R, C] = [((r % f.names.length) + f.names.length) % f.names.length, ((c % S.length) + S.length) % S.length]; const x = S[C].vals[R]; const [a, b] = ends[C]; return { n: nm(R), col: String(S[C].name ?? ''), x, f: Number.isFinite(x) ? clamp((x - a) / (b - a), 0, 1) : 0, s: L.fmt(x) }; };
  return (L.readings = { ends, lists: { names: f.names.map((_, i) => nm(i)), cols: S.map((s) => String(s.name ?? '')) }, R: f.names.length, C: S.length, one, many: (r, c, down) => (S.length > 1 && !down ? S.map((_, i) => ({ ...one(r, i), n: String(S[i].name ?? '') })) : f.names.map((_, i) => one((r + i) % f.names.length, c))) });
}

const DRAW = {
  dial(g) {
    const { r, v } = g;
    const [a0, a1] = [-TAU * 0.375, TAU * 0.375];
    const p = (t, q) => [Math.sin(t) * q, -Math.cos(t) * q];
    for (let i = 0; i <= 40; i++) { const t = mix(a0, a1, i / 40); g.ln([p(t, r * 0.97), p(t, r * (i % 5 ? 0.9 : 0.84))], i % 5 ? 0.7 : 1); }
    for (let i = 0; i <= 8; i += 2) { const [x, y] = p(mix(a0, a1, i / 8), r * 0.66); g.say(x, y, String(i), 0.9); }
    if (g.full) for (let i = 0; i < 8; i++) if ((i + 0.5) / 8 < v.f) g.arc(0, 0, r * 0.74, r * 0.8, mix(a0, a1, i / 8) + 0.02, mix(a0, a1, (i + 1) / 8) - 0.02);
    const t = mix(a0, a1, v.f + g.beat * 0.02);
    g.ln([p(t + Math.PI, r * 0.14), p(t, r * 0.62)], 2.2); g.dot(0, 0, r * 0.05);
    g.say(0, r * 0.32, v.n, 0.8, r * 1.1); g.say(0, r * 0.52, v.s, 0.9, r * 1.1);
  },
  clock(g) {
    const { r } = g; const p = (t, q) => [Math.sin(t) * q, -Math.cos(t) * q];
    for (let i = 0; i < 60; i++) { const t = (i / 60) * TAU; g.ln([p(t, r * 0.98), p(t, r * (i % 5 ? 0.92 : 0.86))], i % 5 ? 0.7 : 1.3); }
    for (let i = 1; i <= 12; i++) { const [x, y] = p((i / 12) * TAU, r * 0.7); g.say(x, y, String(i), 1); }
    g.many.slice(0, 3).forEach((m, i) => { g.is(m); const t = (m.f + g.beat * 0.01) * TAU * 0.97; g.ln([p(t + Math.PI, r * 0.12), p(t, r * [0.4, 0.58, 0.68][i])], [3, 1.8, 0.8][i]); });
    g.dot(0, 0, r * 0.05); g.say(0, r * 0.32, g.many[0].n, 0.8, r);
  },
  ring(g) {
    const { r, v } = g;
    if (g.full) { g.arc(0, 0, r * 0.52, r * 0.9, 0, TAU * Math.max(0.001, v.f)); g.arc(0, 0, r * 0.94 - g.lw, r * 0.94, 0, TAU); }
    else { g.arc(0, 0, r * 0.78, r * 0.94, 0, TAU * Math.max(0.001, v.f)); for (let i = 0; i < 48; i++) { const t = (i / 48) * TAU; g.ln([[Math.sin(t) * r * 0.7, -Math.cos(t) * r * 0.7], [Math.sin(t) * r * 0.65, -Math.cos(t) * r * 0.65]], 0.7); } }
    g.say(0, 0, v.s, g.full ? 1.2 : 1.8, r * (g.full ? 0.8 : 1.15)); if (!g.full) g.say(0, r * 0.3, v.n, 0.8, r);
  },
  knobs(g) {
    const n = clamp(Math.round(g.w / (g.h * 1.25)), 1, 14); const [cw, r] = [g.w / n, g.h * 0.3];
    for (let i = 0; i < n; i++) { const m = g.many[i % g.many.length]; g.is(m); const x = -g.w / 2 + (i + 0.5) * cw; const t = -TAU * 0.375 + m.f * TAU * 0.75; g.arc(x, 0, r - g.lw * 1.2, r, 0, TAU); g.ln([[x, 0], [x + Math.sin(t) * r * 0.95, -Math.cos(t) * r * 0.95]], 1.6); if (g.full && m.f > 0.6) g.dot(x, 0, r * 0.55); g.say(x, -g.h * 0.43, m.n, 1, cw * 0.95, g.h * 0.16); g.say(x, g.h * 0.43, m.s, 1, cw * 0.95, g.h * 0.16); }
  },
  screen(g) {
    const { w, h, r, v } = g; const ink = g.full ? g.other : g.c;
    if (g.full) g.pane(-w / 2, -h / 2, w, h, r * 0.12); else g.box(-w / 2, -h / 2, w, h);
    g.around(w, h, r * 0.1);
    for (let i = 0; i < 72; i++) { const t = (i / 72) * TAU; const q = r * 0.66; g.ln([[Math.sin(t) * q, -Math.cos(t) * q], [Math.sin(t) * q * (i % 6 ? 0.96 : 0.9), -Math.cos(t) * q * (i % 6 ? 0.96 : 0.9)]], i % 6 ? 0.7 : 1.1, ink); }
    const t = (v.f + g.beat * 0.01) * TAU; const q = r * 0.6;
    g.ln([[Math.sin(t) * -q, Math.cos(t) * q], [Math.sin(t) * q, -Math.cos(t) * q]], 1, ink); g.ring(0, 0, r * 0.05, 1, ink);
    g.ln([[-r * 0.2, 0], [-r * 0.08, 0]], 1, ink); g.ln([[r * 0.08, 0], [r * 0.2, 0]], 1, ink);
    [[-0.94, -0.86, 'l'], [0.94, -0.86, 'r'], [-0.94, 0.88, 'l'], [0.94, 0.88, 'r'], [-0.94, 0, 'l'], [0.94, 0, 'r']].forEach(([x, y, al], i) => { const m = g.many[i % g.many.length]; g.is(m); g.say(x * w * 0.5, y * h * 0.5, m.n, 0.8, w * 0.3, 0, ink, al); g.say(x * w * 0.5, y * h * 0.5 + (y > 0.5 ? -1 : 1) * r * 0.1, m.s, 0.8, w * 0.3, 0, ink, al); });
    g.say(-r * 0.32, 0, v.s, 0.8, r * 0.24, 0, ink); g.say(r * 0.34, 0, g.many[1 % g.many.length].s, 0.8, r * 0.24, 0, ink);
  },
  plot(g) {
    const { r, v } = g; const q = r * 0.7;
    g.around(g.w, g.h, r * 0.08); g.box(-q, -q, q * 2, q * 2); g.ring(0, 0, q * 0.48); g.ln([[q * 0.18, -q], [q * 0.18, q]], 0.8); g.ln([[-q, 0], [-q * 0.8, 0]]); g.ln([[q * 0.8, 0], [q, 0]]);
    const t = (v.f - 0.5) * 1.4 + g.beat * 0.03; g.ln([[-Math.cos(t) * q * 0.62, -Math.sin(t) * q * 0.62], [Math.cos(t) * q * 0.62, Math.sin(t) * q * 0.62]], 1);
    for (let i = 0; i < 9; i++) { const z = -q + ((i + 1) / 10) * q * 2; g.ln([[z, q], [z, q * 0.94]], 0.7); g.ln([[-q, z], [-q * 0.94, z]], 0.7); }
    g.many.slice(0, 12).forEach((m, i) => { g.is(m); const a = luck(i, 3) * TAU; const d = m.f * q * 0.9; const [x, y] = [Math.cos(a) * d, Math.sin(a) * d]; if (i < 3) g.say(x + r * 0.05, y, m.s, 0.7, r * 0.4, 0, g.c, 'l'); g.dot(x, y, r * 0.014); });
    [[-0.9, -1.1], [0, -1.1], [0.8, -1.1], [-0.8, 1.12], [0, 1.12], [0.8, 1.12]].forEach(([x, y], i) => g.say(x * q, y * q, g.many[i % g.many.length].n, 0.75, q * 0.7));
  },
  globe(g) {
    const { r } = g; const q = r * 0.94; const turn = g.beat * 0.1;
    g.ring(0, 0, q); g.ring(0, 0, q * 0.12);
    g.many.slice(0, 7).forEach((m, i, all) => { g.is(m); const z = ((i + 1) / (all.length + 1)) * 2 - 1; const h = Math.sqrt(1 - z * z) * q; g.ln([[-h, z * q], [h, z * q]], 0.5 + m.f); });
    for (let i = 0; i < 6; i++) { const e = Math.sin(((i / 6 + turn) % 1) * Math.PI - Math.PI / 2); g.ln(Array.from({ length: 33 }, (_, j) => { const t = (j / 32) * Math.PI - Math.PI / 2; return [Math.cos(t) * q * e, Math.sin(t) * q]; }), 0.7); }
    g.say(0, 0, g.v.n.slice(0, 1), 1.2);
  },
  sweep(g) {
    const { r } = g; const q = r * 0.86;
    for (const z of [0.18, 0.42, 0.64, 0.84, 1]) g.ring(0, 0, q * z, z === 1 ? 1.4 : 0.8);
    for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; g.ln([[Math.sin(t) * q * 0.18, -Math.cos(t) * q * 0.18], [Math.sin(t) * q, -Math.cos(t) * q]], 0.6); }
    for (let i = 0; i < 48; i++) { const t = (i / 48) * TAU; g.ln([[Math.sin(t) * q, -Math.cos(t) * q], [Math.sin(t) * r * 0.95, -Math.cos(t) * r * 0.95]], 0.8); }
    g.many.slice(0, 24).forEach((m, i, all) => { g.is(m); const t = (i / all.length) * TAU + g.beat * 0.05; g.dot(Math.sin(t) * q * (1 - m.f * 0.8), -Math.cos(t) * q * (1 - m.f * 0.8), r * (0.02 + 0.03 * m.f)); });
    if (g.full) { const t = g.v.f * TAU; g.arc(0, 0, q * 0.18, q, t - 0.5, t); }
    g.say(0, 0, g.v.n.slice(0, 1), 1.4);
  },
  horizon(g) {
    const { r, v } = g; const t = (v.f - 0.5) * 0.7 + g.beat * 0.03; const q = r * 0.62; const m = g.many[1 % g.many.length].f;
    const rot = ([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
    const cut = (0.5 - m) * q * 0.7; const a = Math.acos(clamp(-cut / q, -1, 1));
    g.poly(Array.from({ length: 33 }, (_, i) => { const z = mix(-a, a, i / 32); return rot([Math.sin(z) * q, -Math.cos(z) * q]); }));
    for (let i = 1; i < 5; i++) { const y = cut + (i * q) / 4.5; const h = Math.sqrt(Math.max(0, q * q - y * y)) * (i % 2 ? 0.5 : 0.8); g.ln([rot([-h, y]), rot([h, y])], 0.9); }
    for (let i = 1; i < 4; i++) { const y = cut - (i * q) / 4.5; g.ln([rot([-q * 0.25, y]), rot([q * 0.25, y])], 0.8, g.other); }
    for (let i = 0; i <= 12; i++) { const z = mix(-0.85, 0.85, i / 12); const s = i % 3 ? 0.08 : 0.16; g.ln([[Math.sin(z) * r * 0.78, -Math.cos(z) * r * 0.78], [Math.sin(z) * r * (0.78 + s), -Math.cos(z) * r * (0.78 + s)]], 0.9, 1); }
    g.ln([[-r * 1.02, 0], [-r * 0.8, 0]], 1.2, 1); g.ln([[r * 0.8, 0], [r * 1.02, 0]], 1.2, 1); g.ln([[-r * 0.3, 0], [-r * 0.12, 0], [0, r * 0.12], [r * 0.12, 0], [r * 0.3, 0]], 1.3, 1);
    g.say(r * 0.75, r * 0.8, v.s, 0.8, r * 0.6);
  },
  arch(g) {
    const { r, v, w } = g;
    for (let i = 0; i <= 18; i++) { const z = mix(-0.75, 0.75, i / 18) + Math.PI; const s = i % 3 ? 0.1 : 0.16; g.ln([[Math.sin(z) * r * 0.86, -Math.cos(z) * r * 0.86 - r * 0.02], [Math.sin(z) * r * (0.86 - s), -Math.cos(z) * r * (0.86 - s) - r * 0.02]], 0.9); }
    const t = -(0.1 + v.f * 0.5) + g.beat * 0.02; const p = (x, y) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
    for (let i = -1; i <= 2; i++) { const y = i * r * 0.27; const e = r * 0.05; g.ln([p(-r * 0.42, y + e), p(-r * 0.42, y), p(-r * 0.12, y)], 1); g.ln([p(r * 0.12, y), p(r * 0.42, y), p(r * 0.42, y + e)], 1); g.say(...p(r * 0.5, y), String(Math.abs(i * 5)), 0.7); }
    g.ln([[-r * 0.1, -r * 0.15], [-r * 0.05, -r * 0.1], [0, -r * 0.16], [r * 0.05, -r * 0.1], [r * 0.1, -r * 0.15]], 1.1);
    const top = -g.h * 0.46; g.many.slice(0, 4).forEach((m, i, all) => { g.is(m); const x = mix(-w * 0.32, w * 0.32, all.length > 1 ? i / (all.length - 1) : 0.5); g.ln([[x, top + r * 0.08], [x, top + r * 0.2]], 0.9); g.say(x, top, m.s, 0.75, w * 0.2); });
    [-1, 1].forEach((e, i) => { const m = g.many[(i + 4) % g.many.length]; g.is(m); g.box(e > 0 ? w * 0.5 - r * 0.36 : -w * 0.5, -r * 0.52, r * 0.36, r * 0.14); g.say(e * (w * 0.5 - r * 0.18), -r * 0.45, m.s, 0.8, r * 0.34); g.say(e * (w * 0.5 - r * 0.18), -r * 0.62, m.n, 0.65, r * 0.4); });
    g.ring(r * 0.62, -r * 0.18, r * 0.14); g.ring(-r * 0.25, r * 0.28, r * 0.05); g.say(-r * 0.66, r * 0.05, v.n, 0.7, r * 0.4); g.say(-r * 0.66, r * 0.28, v.s, 0.7, r * 0.4);
  },
  scheme(g) {
    const { r } = g; const q = r * 0.6;
    g.around(g.w, g.h, r * 0.08);
    g.ln([[-q * 0.16, -q * 0.66], [q * 0.16, -q * 0.66], [q * 0.16, -q * 0.2], [q * 0.7, q * 0.28], [q * 0.7, q * 0.44]], 1); g.ln([[-q * 0.16, -q * 0.66], [-q * 0.16, -q * 0.2], [-q * 0.7, q * 0.28], [-q * 0.7, q * 0.44]], 1);
    const seats = [[0, -0.82], [0, -0.45], [-0.3, 0.06], [0.3, 0.06], [-0.55, 0.3], [0.55, 0.3], [-0.92, 0.18], [0.92, 0.18], [-0.45, -0.62], [0.45, -0.62], [0, 0.62], [-0.72, 0.7], [0.72, 0.7]];
    seats.forEach(([x, y], i) => { const m = g.many[i % g.many.length]; g.is(m); const [X, Y] = [x * q, y * q]; if (i > 1 && i < 6) { const z = q * (0.05 + 0.05 * m.f); g.ln([[X - z, Y - z], [X + z, Y + z]], 1.2); g.ln([[X - z, Y + z], [X + z, Y - z]], 1.2); } if (i > 10 && m.f > 0.5) { g.pane(X - q * 0.13, Y - q * 0.06, q * 0.26, q * 0.12, 0); g.say(X, Y, m.s, 0.75, q * 0.24, 0, g.other); } else g.say(X, Y + (i > 1 && i < 6 ? q * 0.16 : 0), m.s, 0.75, q * 0.4); if (i < 2 || i > 7) g.say(X, Y - q * 0.13, m.n, 0.65, q * 0.45); });
  },
  tank(g) {
    const { w, h } = g; const m = (i) => g.many[i % g.many.length]; const [bw, bh] = [w * 0.34, h * 0.32];
    g.box(-bw / 2, -h * 0.5, bw, bh, 1.3); g.pane(-bw / 2, -h * 0.5 + bh * (1 - m(0).f), bw, bh * m(0).f, 0); for (let i = 1; i < 3; i++) g.ln([[-bw / 2, -h * 0.5 + (bh * i) / 3], [bw / 2, -h * 0.5 + (bh * i) / 3]], 1, g.other);
    for (let i = 0; i < 3; i++) { const x = (i - 1) * bw * 0.52 - bw * 0.2; const y = -h * 0.5 + bh * 1.2; const [a, b] = [bw * 0.4, bh * 0.42]; g.box(x, y, a, b, 1.2); const f = m(i + 1).f; g.pane(x, y + b * (1 - f), a, b * f, 0); g.say(x + a / 2, y + b * 1.35, m(i + 1).s, 0.7, a); }
    g.say(-w * 0.44, -h * 0.22, m(0).s, 1.5, w * 0.24, 0, g.c, 'l'); g.say(-w * 0.44, -h * 0.05, m(0).n, 0.8, w * 0.25, 0, g.c, 'l');
    for (let i = 0; i < 2; i++) { g.say(w * 0.3, -h * (0.42 - i * 0.1), m(i + 4).n, 0.75, w * 0.18, 0, g.c, 'l'); g.say(w * 0.5, -h * (0.42 - i * 0.1), m(i + 4).s, 0.75, w * 0.14, 0, g.c, 'r'); }
    g.ln([[-w * 0.5, h * 0.12], [w * 0.5, h * 0.12]], 0.9); g.ln([[w * 0.16, h * 0.12], [w * 0.16, h * 0.5]], 0.9);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const q = m(i * 3 + j + 6); g.say(-w * 0.36 + i * w * 0.14, h * (0.22 + j * 0.1), j ? q.s : q.n, 0.7, w * 0.13); }
    for (let i = 0; i < 2; i++) { const [x, y, r] = [w * (0.27 + i * 0.15), h * 0.29, h * 0.11]; g.arc(x, y, r * (i ? 0.35 : 0.72), r, 0, TAU); g.say(x, h * 0.46, m(i + 2).s, 0.7, w * 0.13); }
  },
  keys(g) {
    const { w, h } = g; const C = clamp(Math.round((w / h) * 3.8), 1, 12); const R = 5; const [cw, ch] = [w / C, h / R]; const pad = Math.min(cw, ch) * 0.07;
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      if (!j && i && i < C - 2) continue;
      const m = g.many[(j * C + i) % g.many.length]; g.is(m); const wide = !j && !i && C > 2 ? C - 2 : 1; const [x, y] = [-w / 2 + i * cw, -h / 2 + j * ch]; const last = !j && i === C - 1;
      if (g.full && m.f > 0.72) { g.pane(x + pad, y + pad, cw * wide - pad * 2, ch - pad * 2, 0); g.say(x + (cw * wide) / 2, y + ch / 2, m.s, 1, cw * 0.8, ch * 0.4, g.other); continue; }
      g.box(x + pad, y + pad, cw * wide - pad * 2, ch - pad * 2); if (last) g.pane(x + pad, y + pad, cw - pad * 2, ch * 0.2, 0);
      if (j === 1 && i === C - 1) { g.ln([[x + pad, y + pad], [x + cw - pad, y + ch - pad]], 0.8); g.ln([[x + pad, y + ch - pad], [x + cw - pad, y + pad]], 0.8); }
      else g.say(x + (cw * wide) / 2, y + ch * (last ? 0.62 : 0.5), i < C - 2 && j ? String((j - 1) * (C - 2) + i + 1) : wide > 1 ? m.n : m.s, 1, cw * wide * 0.8, ch * 0.34);
    }
  },
  list(g) {
    const { w, h } = g; const n = clamp(Math.round((h / w) * 7), 1, 24); const s = Math.min(h / n / 1.4, w * 0.16);
    for (let i = 0; i < n; i++) { const m = g.many[i % g.many.length]; g.is(m); const y = -h / 2 + ((i + 0.5) / n) * h; const on = g.full && m.f > 0.7; if (on) g.pane(w * 0.02, y - s * 0.62, w * 0.48, s * 1.24, 0); g.say(-w / 2, y, m.n, 1, w * 0.5, s, g.c, 'l'); g.say(w * 0.48, y, m.s, 1, w * 0.44, s, on ? g.other : g.c, 'r'); }
  },
  ruler(g) {
    const { w, h, v } = g; const lie = w > h; const [a, b] = lie ? [w, h] : [h, w]; const at = (u, q) => (lie ? [u, q] : [q, -u]);
    for (let i = 0; i <= 30; i++) { const u = -a / 2 + (i / 30) * a; g.ln([at(u, b * 0.2), at(u, b * (0.2 - (i % 5 ? 0.18 : 0.34)))], i % 5 ? 0.7 : 1.1); }
    g.ln([at(-a / 2, b * 0.2), at(a / 2, b * 0.2)], 0.9); const u = mix(-a / 2, a / 2, clamp(v.f + g.beat * 0.01, 0, 1)); const e = b * 0.12;
    g.poly([at(u, b * 0.24), at(u - e, b * 0.42), at(u + e, b * 0.42)]); g.say(...at(u, -b * 0.34), v.s, 1, lie ? a * 0.3 : b * 0.7, b * (lie ? 0.24 : 0.2));
  },
  ticks(g) { const n = clamp(Math.round((g.w / g.h) * 1.2), 2, 60); for (let i = 0; i < n; i++) { const m = g.many[i % g.many.length]; g.is(m); const x = -g.w / 2 + ((i + 0.5) / n) * g.w; const q = g.h * (0.12 + 0.38 * m.f); if (g.full) g.pane(x - g.w / n / 4, g.h / 2 - q * 2, g.w / n / 2, q * 2, 0); else g.ln([[x, -q], [x, q]], 1.6); } },
  alert(g) {
    const { w, h } = g; const q = Math.min(w, h) * (0.34 - 0.24 * g.v.f); const slot = g.text ? Math.min(h * 0.42, w * 0.3) : 0;
    const strip = (y0, y1) => { const n = Math.max(2, Math.round(w / q / 1.6)); const s = w / n; const lean = y1 - y0; for (let i = -Math.ceil(lean / s) - 1; i < n; i++) { const x = -w / 2 + i * s + g.beat * 0; const clip = (X, y) => [clamp(X, -w / 2, w / 2), y]; const P0 = [[x, y1], [x + s * 0.5, y1], [x + s * 0.5 + lean, y0], [x + lean, y0]]; const out = cutSides(P0, -w / 2, w / 2); if (out.length > 2) g.poly(out); void clip; } };
    if (slot) { strip(-h / 2, -slot / 2 - h * 0.04); strip(slot / 2 + h * 0.04, h / 2); g.say(0, 0, `${g.v.n} ${g.v.s}`, 1, w * 0.96, slot * 0.8); } else strip(-h / 2, h / 2);
  },
  lamps(g) { const n = clamp(Math.round(g.w / g.h / 1.1), 1, 24); const r = Math.min(g.h, g.w / n) * 0.26; for (let i = 0; i < n; i++) { const m = g.many[i % g.many.length]; g.is(m); const x = -g.w / 2 + ((i + 0.5) / n) * g.w; if (m.f > 0.5) g.dot(x, -g.h * 0.12, r); else g.ring(x, -g.h * 0.12, r * 0.92, 1.3); g.say(x, g.h * 0.36, m.n, 1, (g.w / n) * 0.95, g.h * 0.2); } },
  levels(g) { const M = g.many.slice(0, 40); const s = g.w / M.length; const n = 12; M.forEach((m, i) => { g.is(m); const x = -g.w / 2 + i * s; if (g.full) g.pane(x + s * 0.12, g.h / 2 - g.h * m.f, s * 0.76, g.h * m.f, 0); else for (let j = 0; j < n; j++) { const on = (j + 0.5) / n < m.f; const y = g.h / 2 - ((j + 1) / n) * g.h; if (on) g.pane(x + s * 0.12, y + g.h * 0.012, s * 0.76, g.h / n - g.h * 0.024, 0); else g.ln([[x + s * 0.35, y + g.h / n / 2], [x + s * 0.65, y + g.h / n / 2]], 0.6); } }); },
  line(g) { const M = g.many; const p = M.map((m, i) => [-g.w / 2 + (M.length > 1 ? i / (M.length - 1) : 0.5) * g.w, g.h * 0.46 - m.f * g.h * 0.88]); if (g.full) g.poly([...p, [g.w / 2, g.h / 2], [-g.w / 2, g.h / 2]], tint(g.hue, g.ground, 0.6)); for (let i = 0; i <= 4; i++) g.ln([[-g.w / 2, -g.h / 2 + (i / 4) * g.h], [g.w / 2, -g.h / 2 + (i / 4) * g.h]], 0.35); g.ln(p, 1.8); const top = M.reduce((a, b, i) => (b.f > M[a].f ? i : a), 0); g.ring(...p[top], g.r * 0.05, 1.4); g.say(clamp(p[top][0], -g.w * 0.35, g.w * 0.35), p[top][1] + g.r * 0.17, M[top].s, 1, g.w * 0.4); },
  spectrum(g) { const n = clamp(Math.round((g.w / g.h) * 26), 12, 160); for (let i = 0; i < n; i++) { const m = g.many[Math.floor((i / n) * g.many.length)]; g.is(m); const q = g.h * 0.5 * clamp(m.f * (0.3 + 0.7 * luck(i, 4)) + 0.02 + 0.06 * g.beat * luck(i, 7), 0.02, 1); const x = -g.w / 2 + ((i + 0.5) / n) * g.w; g.ln([[x, -q], [x, q]], 1); } },
  meter(g) { const n = clamp(Math.round((g.w / g.h) * 2.4), 4, 60); const s = g.w / n; const h = g.text ? g.h * 0.55 : g.h; for (let i = 0; i < n; i++) { const x = -g.w / 2 + i * s; if ((i + 0.5) / n < g.v.f) g.pane(x + s * 0.12, g.h / 2 - h, s * 0.76, h, 0); else g.box(x + s * 0.12, g.h / 2 - h, s * 0.76, h, 0.7); } g.say(-g.w / 2, -g.h * 0.3, g.v.n, 1, g.w * 0.6, g.h * 0.3, g.c, 'l'); g.say(g.w / 2, -g.h * 0.3, g.v.s, 1, g.w * 0.36, g.h * 0.3, g.c, 'r'); },
  number(g) { if (g.full) g.pane(-g.w / 2, -g.h / 2, g.w, g.h, 0); const ink = g.full ? g.other : g.c; g.say(0, g.h * 0.08, g.v.s, 1, g.w * 0.92, g.h * 0.62, ink); g.say(0, -g.h * 0.36, g.v.n, 1, g.w * 0.92, g.h * 0.15, ink); },
  dots(g) { const M = g.many.slice(0, 48); const C = M.length; const s = Math.min(g.w / C, g.h / 6); const R = clamp(Math.round(g.h / s), 2, 40); const [sx, sy] = [g.w / C, g.h / R]; M.forEach((m, i) => { g.is(m); for (let j = 0; j < R; j++) { const on = (j + 0.5) / R < m.f; const [x, y] = [-g.w / 2 + (i + 0.5) * sx, g.h / 2 - (j + 0.5) * sy]; const r = Math.min(sx, sy) * (on ? 0.4 : 0.1); if (g.full) g.pane(x - r, y - r, r * 2, r * 2, 0); else g.dot(x, y, r); } }); },
  orbit(g) { const M = g.many.slice(0, 9); M.forEach((m, i) => { g.is(m); const q = g.r * 0.95 * ((i + 1) / M.length); g.ring(0, 0, q - g.lw, 0.8); const t = m.f * TAU + g.beat * 0.06 * (i % 2 ? 1 : -1); g.dot(Math.sin(t) * q, -Math.cos(t) * q, g.r * (0.025 + 0.05 * m.f)); if (g.full) g.arc(0, 0, q - g.lw * 2.4, q, 0, m.f * TAU); }); g.dot(0, 0, g.r * 0.05); },
  tray(g) {
    const { w, h, v } = g; const [a, b] = [w * 0.38, h * 0.52];
    g.ln([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2 + a, h / 2], [-w / 2 + a, -h / 2 + b], [-w / 2, -h / 2 + b], [-w / 2, -h / 2]], 1);
    const x = -w / 2 + a * 0.46; const [y0, y1] = [-h / 2 + b * 1.08, h / 2]; const s = a * 0.17; g.ln([[x - s, y0 + h * 0.1], [x - s, y1 - s], [x, y1], [x + s, y1 - s], [x + s, y0 + h * 0.1]], 0.9);
    const y = mix(y1 - h * 0.12, y0 + h * 0.06, v.f); g.pane(x - a * 0.42, y - h * 0.06, a * 0.84, h * 0.12, 0, g.other); g.box(x - a * 0.42, y - h * 0.06, a * 0.84, h * 0.12, 1.2); g.say(x, y, v.s, 1, a * 0.74, h * 0.05);
    for (let i = 0; i < 3; i++) g.say(-w * 0.22, -h * (0.24 - i * 0.045), g.many[i % g.many.length].n, 1, w * 0.4, h * 0.032);
    g.ring(w * 0.03, h * 0.38, h * 0.045, 1.2); g.ln([[w * 0.03, h * 0.38], [w * 0.03 + h * 0.03, h * 0.35]], 1.2); g.say(w * 0.03, h * 0.27, v.n, 1, w * 0.4, h * 0.036);
  },
};
/** Corta o polígono entre dois x. */
function cutSides(p, a, b) {
  const by = (list, keep, at) => { const out = []; list.forEach((q, i) => { const z = list[(i + 1) % list.length]; if (keep(q)) out.push(q); if (keep(q) !== keep(z)) { const t = (at - q[0]) / (z[0] - q[0]); out.push([at, mix(q[1], z[1], t)]); } }); return out; };
  return by(by(p, (q) => q[0] >= a, a), (q) => q[0] <= b, b);
}

/** Desenha uma peça. x, y, w e h já na medida da página. */
export function drawPart(L, it, X, Y, w, h, id = 0) {
  // limpa: passa por cima dos efeitos da peça, como a letra
  if (it.clean) { const base = L; L = Object.create(base, { push: { value: (m) => base.push({ ...m, crisp: 1 }) } }); L.kit = { ...base.kit, text: (x, y, t, m = {}) => base.kit.text(x, y, t, m) }; }
  if (it.back) { const q = 10 * L.u; L.push({ k: 'rect', x: X - w / 2 - q, y: Y - h / 2 - q, w: w + q * 2, h: h + q * 2, c: L.bg || L.ground || '#000000', see: 0.8, ...solid, part: id }); }
  if (it.k.startsWith('c:')) {
    const I = L.sub(it.k.slice(2), { x: X - w / 2, y: Y - h / 2, w, h }, { axis: it.text && L.o.axis, cover: 'none' });
    for (const m of I.out) L.push({ ...m, part: id });
    return;
  }
  const D = readings(L);
  if (!D) return void L.no('num');
  const v = D.one(it.r, it.v);
  const many = D.many(it.r, it.v, it.down);
  const r = Math.min(w, h) / 2;
  const hue = hex(L, it.c);
  const ground = L.ground || '#000000';
  const lw = 1.1 * L.u * it.l * (L.o.weight ?? 1);
  const T = Math.max(r * 0.13, 3.6 * L.u) * it.t;
  const more = { o: wait(id, 40) * 0.6, tip: DIALS[it.k]?.[3] > 1 ? undefined : [v.n, v.col, v.s], part: id };
  const at = ([x, y]) => [X + x, Y + y];
  const g = {
    // daqui pra frente o desenho é deste número
    is: (m) => m && (more.tip = [m.n, m.n === m.col ? v.n : m.col, m.s]),
    w, h, r, v, many, lw, T, hue, ground, c: hue, other: it.full ? ground : hue, full: it.full, text: it.text, beat: wave(L, luck(id, 7)),
    ln: (p, m = 1, c) => L.push({ k: 'line', flat: true, p: p.map(at), w: lw * m, c: c === 1 ? hex(L, it.c + 1) : c ?? hue, ...solid, ...more }),
    box: (x, y, a, b, m = 1) => g.ln([[x, y], [x + a, y], [x + a, y + b], [x, y + b], [x, y]], m),
    pane: (x, y, a, b, q = 0, c = hue) => { if (a <= 0 || b <= 0) return; if (!q) return L.push({ k: 'rect', x: X + x, y: Y + y, w: a, h: b, c, ...solid, ...more }); const p = []; for (const [cx, cy, s] of [[x + a - q, y + q, 0], [x + a - q, y + b - q, 1], [x + q, y + b - q, 2], [x + q, y + q, 3]]) for (let i = 0; i <= 6; i++) { const t = ((s + i / 6) / 4) * TAU; p.push(at([cx + Math.sin(t) * q, cy - Math.cos(t) * q])); } L.push({ k: 'poly', p, c, ...solid, ...more }); },
    poly: (p, c = hue) => L.push({ k: 'poly', p: p.map(at), c, ...solid, ...more }),
    arc: (x, y, r0, r1, a0, a1, c = hue) => L.push({ k: 'arc', x: X + x, y: Y + y, r0: Math.max(0, r0), r1, a0, a1, c, ...solid, ...more }),
    ring: (x, y, q, m = 1, c = hue) => g.arc(x, y, q - (lw * m) / 2, q + (lw * m) / 2, 0, TAU, c),
    dot: (x, y, q, c = hue) => L.push({ k: 'dot', x: X + x, y: Y + y, r: q, c, ...solid, ...more }),
    say: (x, y, t, m = 1, room = 0, s = 0, c = hue, al = 'c') => { if (!it.text || t == null || t === '') return; const size = s ? s * it.t : T * m; const fit = room ? L.kit.fit(String(t), room, size, 500) : String(t); L.kit.text(X + x, Y + y, fit, { s: size, w: 500, al, b: 'm', c, part: id }); },
    // marcas curtas nos quatro lados
    around: (a, b, s) => { for (let i = 0; i < 5; i++) { const u = mix(-0.62, 0.62, i / 4) / 2; for (const e of [-1, 1]) { g.ln([[u * a, (e * b) / 2 + e * s * 0.5], [u * a, (e * b) / 2 + e * s * 1.4]], 1.7, it.full ? 1 : undefined); g.ln([[(e * a) / 2 + e * s * 0.5, u * b], [(e * a) / 2 + e * s * 1.4, u * b]], 1.7, it.full ? 1 : undefined); } } },
  };
  DRAW[it.k](g);
}

/** O que o instrumento sozinho está medindo: de quem é o número, quanto é e até onde a escala vai. */
export function dialCaption(L, it, one, x, y, w, T) {
  const D = readings(L);
  if (!D) return;
  const v = D.one(it.r, it.v);
  const [lo, hi] = D.ends[((it.v % D.C) + D.C) % D.C];
  const names = one ? [v.n, D.C > 1 ? v.col : ''] : [it.down ? v.col : D.C > 1 ? v.n : v.col];
  const right = `${L.fmt(lo)} – ${L.fmt(hi)}`;
  const say = (t, px, al, size, weight) => L.kit.text(px, y, L.kit.fit(t, w * 0.6, size, weight), { s: size, w: weight, al, b: 'm', c: 'fg' });
  say([one ? v.s : '', ...names].filter(Boolean).join('  '), x - w / 2, 'l', T, 700);
  if (L.o.scaleKey) say(right, x + w / 2, 'r', T * 0.8, 500);
}

/** O centro e a medida do painel: o mesmo arranjo serve em qualquer formato. */
export function boardOf(L, list) {
  const P = L.bleed && !L.sheetP ? L.bleed : L.P;
  let [a, b] = [0.42, 0.5];
  if (list) for (const p of list) (a = Math.max(a, Math.abs(p.x) + p.w / 2), b = Math.max(b, Math.abs(p.y) + p.h / 2));
  return { x: P.x + P.w / 2, y: P.y + P.h / 2, s: Math.min(P.w * 0.94 / (a * 2), P.h * 0.92 / (b * 2)) };
}
/** Todas as peças, com a caixa de cada uma guardada pro clique. */
export function drawParts(L, list, B) {
  L.boxes = list.map((it, i) => {
    const [x, y, w, h] = [B.x + it.x * B.s, B.y + it.y * B.s, it.w * B.s, it.h * B.s];
    drawPart(L, it, x, y, w, h, i);
    return [x - w / 2, y - h / 2, w, h];
  });
  L.board = B;
}
