// Cartazes de dado, décima parte: elos entrelaçados e fita de sóis recortados. Tudo de régua e compasso.
import { tell as say } from './art.js';
import { TAU, clamp, luck } from './signal.js';
import { hex } from './signal7.js';
import { page } from './signal8.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const solid = { solid: true };
const HALF = Math.PI;

/** Corta um polígono por um retângulo: nada passa da fita. */
const trim = (p, x0, y0, x1, y1) => {
  let q = p;
  for (const [ax, lim, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = [];
    for (let i = 0; i < q.length; i++) {
      const [a, b] = [q[i], q[(i + 1) % q.length]];
      const [da, db] = [(a[ax] - lim) * s, (b[ax] - lim) * s];
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    q = out;
    if (q.length < 3) return null;
  }
  return q;
};

// ---- elos entrelaçados: um elo largo e um estreito, um passando por dentro do outro ------------------------------------------------------
export function interlink(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.levels), 1, 14);
  const w = P.w / C;
  const z = w / 12; // tudo mede em doze avos da coluna
  const lw = 0.9 * L.u * L.o.weight;
  const [link, ring, body, core] = [0, 1, 2, 3].map((i) => hex(L, i));
  const f = clamp(L.o.thick, 0.3, 1.8);
  const roll = (L.t || 0);
  const clip = (p) => trim(p, P.x, P.y, P.x + P.w, P.y + P.h);
  const poly = (p, c, m) => { const q = clip(p); if (q) L.push({ k: 'poly', p: q, c, ...solid, ...m }); };
  const arc = (cx, cy, r, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
  const pill = (cx, y0, y1, r) => [...arc(cx, y0 + r, r, HALF, TAU), ...arc(cx, y1 - r, r, 0, HALF)];
  const edge = (p) => { if (L.o.weight > 0) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; if (Math.min(a[1], b[1]) < P.y || Math.max(a[1], b[1]) > P.y + P.h) continue; L.push({ k: 'line', flat: true, sharp: true, p: [a, b], w: lw, c: 'bg', see: 0.85 }); } };
  for (let c = 0; c < C; c++) {
    const cx = P.x + (c + 0.5) * w;
    // trilho: listras de um doze avos, espelhadas
    L.push({ k: 'rect', x: cx - w / 2, y: P.y, w: w + 0.5 * L.u, h: P.h, c: 'bg', ...solid });
    [[5, core], [4, ring], [3, ring], [2, core]].forEach(([s, col]) => L.push({ k: 'rect', x: cx - s * z, y: P.y, w: 2 * s * z, h: P.h, c: col, ...solid }));
    if (L.o.weight > 0) for (const s of [-5, -4, -3, 3, 4, 5, 0]) L.push({ k: 'line', flat: true, p: [[cx + s * z, P.y], [cx + s * z, P.y + P.h]], w: lw * 0.8, c: 'bg', see: 0.7 });
    // alturas: o valor estica o trecho reto de cada elo
    let y = P.y - 14 * z - (c % 2 ? 0 : 12 * z) + roll * 0;
    let i = c * 3;
    const parts = [];
    while (y < P.y + P.h + 6 * z) {
      const [r, k] = [i % D.R, Math.floor(i / D.R) % D.C];
      const v = D.get(r, k) ?? 0;
      const wob = 1 + 0.12 * Math.sin((roll + luck(i, c)) * TAU) * (L.t == null ? 0 : 1);
      const tall = (18 + (v - 0.5) * 9 * L.o.sheer * wob) * z * L.o.tall;
      const thin = 12 * z * L.o.tall;
      parts.push({ y0: y, y1: y + Math.max(10.2 * z, tall), v, r, k });
      y += Math.max(10.2 * z, tall) + thin - 6 * z;
      i++;
    }
    parts.forEach((a, j) => {
      const tip = tell(L, D, a.r, a.k);
      const [wide, gap] = [5 * z, z * f];
      const nxt = parts[j + 1]; const old = parts[j - 1];
      // meia-lua azul atrás do elo estreito, por fora
      for (const jy of [a.y0 + z, a.y1 - z]) { const up = jy === a.y0 + z; poly(arc(cx, up ? a.y0 + z : a.y1 - z, 4 * z, 0, TAU, 60), body); edge(arc(cx, jy, 4 * z, 0, TAU, 60)); }
      poly(pill(cx, a.y0, a.y1, wide), link, tip);
      poly(pill(cx, a.y0 + gap, a.y1 - gap, wide - gap), body, tip); edge(pill(cx, a.y0, a.y1, wide)); edge(pill(cx, a.y0 + gap, a.y1 - gap, wide - gap));
      // olho: o valor abre os três discos
      const R = (2 + 2 * (0.5 + (a.v - 0.5) * L.o.sheer)) * z;
      for (const cy of [a.y0 + 5 * z, a.y1 - 5 * z]) [[1, 'bg'], [0.66, link], [0.33, core]].forEach(([s, col]) => { poly(arc(cx, cy, R * s, 0, TAU, 48), col, tip); edge(arc(cx, cy, R * s, 0, TAU, 48)); });
      // halo do elo estreito por dentro do largo
      for (const [cy, is] of [[a.y0 + z, old || c % 2 || 1], [a.y1 - z, 1]]) if (is) {
        const top = cy === a.y0 + z;
        const inside = (rr) => arc(cx, cy, rr, top ? 0 : -HALF, top ? HALF : 0, 40).filter((q) => (top ? q[1] > a.y0 + gap * 0.9 : q[1] < a.y1 - gap * 0.9));
        const cap = (rr, col) => { const lim = wide - gap; const p = inside(rr).map(([x, yy]) => { const cyy = top ? a.y0 + wide : a.y1 - wide; const dy = yy - cyy; const m = (top ? dy < 0 : dy > 0) ? Math.sqrt(Math.max(0, lim * lim - dy * dy)) : lim; return [clamp(x, cx - m, cx + m), yy]; }); if (p.length > 2) { const e = top ? a.y0 + gap : a.y1 - gap; const lim2 = (q) => { const m = Math.sqrt(Math.max(0, lim * lim - (lim - Math.abs(q - e)) ** 2)); return m; }; const m0 = Math.min(rr, lim2(p[0][1])); poly([[cx + m0, p[0][1]], ...p, [cx - m0, p.at(-1)[1]]].concat(arc(cx, top ? a.y0 + wide : a.y1 - wide, lim, top ? -HALF / 2 - Math.asin(m0 / lim) : HALF / 2 + Math.asin(m0 / lim), top ? -HALF / 2 + Math.asin(m0 / lim) : HALF / 2 - Math.asin(m0 / lim), 20)), col); edge(p); } };
        cap(4 * z, body); cap(3 * z, ring);
      }
    });
    // elo estreito: passa por cima do largo de um lado e por baixo do outro
    parts.forEach((a, j) => {
      const b = parts[j + 1]; if (!b) return;
      const [y0, y1] = [a.y1 - 3 * z, b.y0 + 3 * z];
      const tip = tell(L, D, a.r, a.k); const t = z * f;
      const out = pill(cx, y0, y1, 2 * z); const hole = pill(cx, y0 + t, y1 - t, 2 * z - t);
      const q1 = clip(out);
      if (q1) L.push({ k: 'poly', p: q1, c: 'bg', ...solid, ...tip });
      poly(hole, core, tip); edge(out); edge(hole); edge([[cx, Math.max(P.y, y0 + t)], [cx, Math.min(P.y + P.h, y1 - t)]]);
      for (const [cy, s] of [[a.y1 - 5 * z, 1], [b.y0 + 5 * z, -1]]) {
        // o largo volta por cima: no miolo e no lado direito
        const [a0, a1] = [Math.PI / 2 - Math.asin(2.06 / 5), Math.PI / 2 + Math.asin((2 - f) / 5)];
        const seg = [...arc(cx, cy, 5 * z, s * a0, s * a1, 14), ...arc(cx, cy, (5 - f) * z, s * a1, s * a0, 14)];
        poly(seg, link, tip); edge(arc(cx, cy, 5 * z, s * a0, s * a1, 14)); edge(arc(cx, cy, (5 - f) * z, s * a0, s * a1, 14));
      }
    });
  }
}

// ---- fita de sóis: círculos maiores que a fita, cada um com o seu anel de triângulo, losango, dente ou raio ----------------------------------
export function sunstrip(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const R = clamp(Math.round(L.o.levels), 1, 10);
  const gap = (P.h / R) * L.o.gap;
  const h = (P.h - gap * (R - 1)) / R;
  const per = clamp(Math.round(L.o.pieces), 1, 12);
  const teeth = clamp(Math.round(L.o.rills), 6, 160);
  const spin = (L.t || 0) * TAU;
  for (let r = 0; r < R; r++) {
    const y = P.y + r * (h + gap);
    const col = (i) => hex(L, i + r * 3);
    const box = [P.x, y, P.x + P.w, y + h];
    const poly = (p, c, m) => { const q = trim(p, ...box); if (q) L.push({ k: 'poly', p: q, c, ...solid, ...m }); };
    L.push({ k: 'rect', x: P.x, y, w: P.w, h, c: col(1), ...solid });
    const step = P.w / per;
    // a ordem importa: os de baixo primeiro, os de cima cobrem
    for (const j of [...Array(per).keys()].sort((a, b) => [2, 3, 1, 0][(a + r) % 4] - [2, 3, 1, 0][(b + r) % 4] || a - b)) {
      const [a, b] = [(r * per + j) % D.R, (j * 2 + r) % D.C];
      const v = D.get(a, b) ?? 0;
      const tip = tell(L, D, a, b);
      const kind = (j + r) % 4;
      const top = kind === 0 || kind === 3;
      const cx = P.x + (j + [0.3, 0.34, -0.5, 0.6][kind]) * step;
      const cy = top ? y - h * 0.28 : y + h * 1.22;
      const base = Math.max(h, step * 0.62) * [1.02, 0.84, 1.3, 1.08][kind] * (0.9 + 0.2 * v) * L.o.zoom;
      const pt = (rr, t) => [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr];
      const disc = (rr, c) => poly(Array.from({ length: 90 }, (_, i) => pt(rr, (i / 90) * TAU)), c, tip);
      const N = Math.max(8, Math.round(teeth * (0.7 + 0.6 * v)));
      const turn = (kind % 2 ? 1 : -1) * (spin / N) * 2;
      const each = (n, f) => { for (let i = 0; i < n; i++) f(((i + 0.5) / n) * TAU + turn, TAU / n, i); };
      const tri = (r0, r1, n, c, half = 0.5) => each(n, (t, e) => poly([pt(r0, t - e * half), pt(r1, t), pt(r0, t + e * half)], c, tip));
      if (kind === 0) {
        // miolo cheio e duas fileiras de triângulo, com dente por fora
        disc(base * 1.02, col(1)); tri(base * 0.98, base * 1.1, N, col(1)); disc(base * 0.98, col(3)); disc(base * 0.93, col(1));
        disc(base * 0.92, col(2)); tri(base * 0.86, base * 0.92, N * 1.6 | 0, col(1)); disc(base * 0.86, col(1)); tri(base * 0.86, base * 0.8, N * 1.6 | 0, col(2)); tri(base * 0.785, base * 0.84, N * 1.6 | 0, col(0)); disc(base * 0.785, col(0));
      } else if (kind === 1) {
        // coroa de losangos inclinados
        disc(base * 1.06, col(1)); tri(base * 0.99, base * 1.12, N * 0.8 | 0, col(0), 0.32); disc(base * 1.0, col(2));
        each(N * 0.8 | 0, (t, e) => { const s = e * 0.3; poly([pt(base * 0.99, t), pt(base * 0.88, t + s), pt(base * 0.72, t - s * 0.4), pt(base * 0.86, t - s * 1.3)], col(0), tip); poly([pt(base * 1.1, t + e * 0.5), pt(base * 1.03, t + e * 0.8), pt(base * 0.97, t + e * 0.5), pt(base * 1.03, t + e * 0.2)], col(0), tip); });
        disc(base * 0.7, col(2)); tri(base * 0.52, base * 0.62, N * 0.8 | 0, col(0)); disc(base * 0.5, col(1));
      } else if (kind === 2) {
        // arco grosso com dente de serra dos dois lados
        const g = base * 1.32; tri(g * 0.98, g * 1.1, N * 0.7 | 0, col(3), 0.55); disc(g, col(3)); disc(g * 0.86, col(1)); each(N * 0.7 | 0, (t, e) => poly([pt(g * 0.87, t - e * 0.5), pt(g * 0.68, t - e * 0.16), pt(g * 0.87, t + e * 0.5)], col(3), tip)); each(N * 0.7 | 0, (t, e) => poly([pt(g * 0.6, t), pt(g * 0.55, t + e * 0.4), pt(g * 0.49, t), pt(g * 0.55, t - e * 0.4)], col(3), tip));
        disc(g * 0.46, col(1));
      } else {
        // raios em cunha com a ponta partida
        const g = base * 1.12; disc(g * 1.05, col(0)); each(N * 0.9 | 0, (t, e) => { poly([pt(g * 0.42, t - e * 0.22), pt(g * 0.98, t - e * 0.4), pt(g * 1.12, t), pt(g * 0.98, t + e * 0.4), pt(g * 0.42, t + e * 0.22)], col(1), tip); poly([pt(g * 0.98, t + e * 0.1), pt(g * 1.12, t + e * 0.5), pt(g * 0.98, t + e * 0.9), pt(g * 0.9, t + e * 0.5)], col(0), tip); });
        disc(g * 0.42, col(1)); disc(g * 0.37, col(0)); disc(g * 0.33, col(2));
      }
    }
  }
}
