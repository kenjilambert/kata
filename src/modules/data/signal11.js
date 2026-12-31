// Cartazes de dado, quinta parte: luz contínua (pulsos e cenas de calor), a semana
// em pontos, o cubo de pixels pendurado e a pincelada. Tudo sai da tabela.
import { tell } from './art.js';
import { contour, wait } from './layouts.js';
import { TAU, clamp, mix, luck, wave, quad } from './signal.js';
import { hex, full, tint, ease, rough, lump, scale, whole } from './signal7.js';
import { page } from './signal8.js';
import { rampOf } from './field.js';
import { fiveCells } from '../../core/blockLetters.js';

const solid = { solid: true };
/** Fundo claro? Aí a luz vira tinta. */
export const onLight = (L) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(L.ground).slice(i, i + 2), 16)); return 0.3 * r + 0.59 * g + 0.11 * b > 140; };
const step = (a, b, x) => ease(clamp((x - a) / (b - a || 1e-9), 0, 1));
const inks = (L, order) => { const p = L.palette?.length ? L.palette : ['#ffffff', '#888888']; return order.map((i) => p[((i % p.length) + p.length) % p.length]); };

// x, altura, desfoque, força, sobe ou desce, cor
const FORM = [[-0.335, 0.05, 0.3, 0.7, 0, 0.1], [-0.322, 0.12, 0.5, 0.7, 0, 0.7], [-0.306, 0.26, 1.1, 0.6, -0.1, 0.8], [-0.283, 0.55, 0.14, 0.85, 0.16, 0.05], [-0.268, 0.72, 1.2, 0.7, -0.12, 0.7], [-0.242, 0.26, 0.5, 0.75, -0.1, 0.75], [-0.205, 0.17, 1.4, 0.34, 0, 0.22], [-0.17, 0.05, 0.3, 0.8, 0, 0.45], [-0.13, 0.5, 1.2, 0.62, -0.1, 0.1], [-0.11, 0.38, 0.6, 0.7, 0.2, 0.62], [-0.036, 0.78, 0.07, 0.9, 0, 0.85], [0, 1.06, 0.36, 0.95, 0.02, 0.25], [0.036, 0.8, 0.07, 0.92, 0, 0.42], [0.103, 0.44, 0.13, 0.8, 0.03, 0.66], [0.15, 0.27, 1.3, 0.42, 0, 0.2], [0.176, 0.07, 0.5, 0.7, 0, 0.05], [0.232, 0.68, 1.2, 0.62, 0.06, 0.78], [0.25, 0.44, 0.16, 0.8, -0.06, 0], [0.276, 0.22, 1, 0.6, 0.1, 0.6], [0.3, 0.09, 0.5, 0.7, 0, 0.5], [0.318, 0.05, 0.3, 0.7, 0, 0.9]];

// ---- pulsos: lâminas de luz em grupos; a altura é o valor e o foco muda de uma pra outra ----------------------------------------------
export function pulses(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const G = clamp(Math.round(L.o.levels), 1, 12);
  const C = G < 2 ? 1 : Math.max(1, Math.round(Math.sqrt((G * P.w) / P.h / 2.6)));
  const R = Math.ceil(G / C);
  const colors = L.palette?.length ? L.palette : ['#ffffff'];
  const ring = rampOf([...colors, colors[0]]);
  const bg = [1, 3, 5].map((i) => parseInt(L.ground.slice(i, i + 2), 16));
  const T0 = (L.t ?? 0) * TAU;
  const [gw, gh] = [P.w / C, P.h / R];
  for (let g = 0; g < G; g++) {
    const pad = G > 1 ? Math.min(gw, gh) * 0.05 : 0;
    const B = { x: P.x + (g % C) * gw + pad, y: P.y + Math.floor(g / C) * gh + pad, w: gw - pad * 2, h: gh - pad * 2 };
    const ratio = B.w / B.h;
    const blades = [];
    // três lâminas no meio, uma de cada lado, dois grupos e as pontas miúdas
    const N = clamp(Math.round(L.o.pieces), 5, 70);
    for (let i = 0; i < N; i++) {
      const q = N > 1 ? (i / (N - 1)) * (FORM.length - 1) : 10;
      const [a, b] = [FORM[Math.floor(q)], FORM[Math.min(FORM.length - 1, Math.floor(q) + 1)]]; const f = q % 1; const near = FORM[Math.round(q)];
      const x = mix(a[0], b[0], f); const t = clamp((x + 0.34) / 0.68, 0, 0.999); const side = Math.abs(x) > 0.2 ? L.o.bend : 1;
      const v = clamp(D.at(t, (g + 0.5) / G, true) ?? 0, 0, 1);
      const h = clamp(mix(a[1], b[1], f) * side * (0.55 + 0.45 * v) * 0.52 * L.o.tall * (1 + 0.1 * wave(L, luck(i, 5))), 0.004, 0.62);
      const w = (h * (0.165 + 0.3 * Math.exp(-h * 14)) * L.o.weight * (0.9 + 0.2 * luck(i, g + 8))) / ratio;
      blades.push({ x: x * (1 + 0.1 * (luck(i, g + 30) - 0.5)) + 0.5, y: 0.5 + near[4] * h, w, h, blur: near[2] * L.o.blur, hue: near[5] + 0.3 * (luck(i, g + 15) - 0.5), see: near[3], t });
    }
    blades.sort((a, b) => b.blur - a.blur);
    const tint3 = (q, out) => { const z = (((q % 1) + 1) % 1) * 255.9; const j = Math.floor(z); const f = z - j; for (let e = 0; e < 3; e++) out[e] = ring[j * 3 + e] * (1 - f) + ring[j * 3 + 3 + e] * f; };
    const fill = (d, W, H) => {
      const buf = new Float32Array(W * H * 3);
      const c = [0, 0, 0];
      // um resto de cor no fundo, bem fraco
      if (L.o.glow > 0) for (let e = 0; e < 5; e++) { tint3(e / 5 + 0.1, c); const [ux, uy, z] = [(0.08 + 0.21 * e + 0.02 * Math.sin(T0 + e)) * W, (e % 2 ? 0.12 : 0.85) * H, H * 0.62]; for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const k = Math.exp(-(((x - ux) / z) ** 2 + ((y - uy) / z) ** 2) * 1.4) * 0.055 * L.o.glow; for (let q = 0; q < 3; q++) buf[(y * W + x) * 3 + q] += (c[q] / 255) ** 1.6 * k; } }
      for (const b of blades) {
        const [cx, cy, rx, ry] = [b.x * W, b.y * H, Math.max(0.7, b.w * W), Math.max(1, b.h * H)];
        // o brilho em volta é da cor da própria lâmina
        const reach = 1 + b.blur + 1.6 * L.o.glow;
        const [x0, x1] = [Math.max(0, Math.floor(cx - rx * (1 + b.blur * 1.3) - ry * 0.32 * L.o.glow - 2)), Math.min(W - 1, Math.ceil(cx + rx * (1 + b.blur * 1.3) + ry * 0.32 * L.o.glow + 2))];
        const [y0, y1] = [Math.max(0, Math.floor(cy - ry * Math.min(1.7, reach))), Math.min(H - 1, Math.ceil(cy + ry * Math.min(1.7, reach)))];
        for (let y = y0; y <= y1; y++) for (let xx = x0; xx <= x1; xx++) {
          const [a, e] = [(xx + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
          const r = Math.hypot(a, e);
          const soft = Math.max(1.2 / rx, b.blur);
          const body = 1 - step(1 - soft * 0.75, 1 + soft * 0.9, r);
          const halo = L.o.glow > 0 ? Math.exp(-(((xx + 0.5 - cx) / (rx + ry * 0.16)) ** 2 + (e / 1.15) ** 2) * 1.5) * 0.24 * L.o.glow : 0;
          if (body + halo < 0.003) continue;
          // faixas na diagonal, dobradas: a cor corre por dentro do vidro
          const q = b.hue + 0.2 * e + 0.05 * a + 0.09 * Math.sin(e * 3.1 - a * 0.9 + b.hue * 20 + T0) + 0.035 * Math.sin(e * 6.5 + a * 1.5 + b.hue * 9 - T0);
          tint3(q, c);
          const rim = b.blur < 0.3 ? 0.22 * step(0.72, 0.99, r) * body : 0;
          const sheen = 0.16 * Math.max(0, Math.sin(e * 5 + a + b.hue * 12)) * body;
          const i = (y * W + xx) * 3;
          const lit = body * b.see * (0.78 + 0.22 * (1 - r * r));
          for (let z = 0; z < 3; z++) { const col = c[z] / 255; const was = buf[i + z]; const now = clamp(col + rim + sheen, 0, 1); buf[i + z] = was * (1 - lit * 0.86) + now * lit + (col * col * halo) * (1 - was); }
        }
      }
      const day = onLight(L);
      for (let i = 0, j = 0; i < buf.length; i += 3, j += 4) { const n = ((i * 0.61803) % 1) * 1.4 - 0.7; const top = Math.min(1, Math.max(buf[i], buf[i + 1], buf[i + 2])); for (let z = 0; z < 3; z++) { const f = clamp(buf[i + z], 0, 1); d[j + z] = day ? mix(bg[z], (f / Math.max(top, 0.001)) * 255, top) + n : 255 * (1 - (1 - f) * (1 - bg[z] / 255)) + n; } d[j + 3] = 255; }
    };
    // a folha do quadro e a luz por cima, que pode passar da borda
    const over = G > 1 ? Math.min(pad * 1.4, B.h * 0.14) : 0;
    L.push({ k: 'field', x: B.x, y: B.y - over, w: B.w, h: B.h + over * 2, px: G > 1 ? 620 : 1000, fill, solid: true, c: colors[0] });
    if (G > 1) L.push({ k: 'line', p: [[B.x, B.y], [B.x + B.w, B.y], [B.x + B.w, B.y + B.h], [B.x, B.y + B.h], [B.x, B.y]], w: 0.8 * L.u, c: 'fg', ...solid, see: 0.18 });
    for (const b of blades) if (b.h > 0.03) L.push({ k: 'rect', x: B.x + (b.x - b.w) * B.w, y: B.y + (b.y - b.h) * B.h, w: b.w * 2 * B.w, h: b.h * 2 * B.h, c: 'bg', see: 0, ghost: true, tip: tell(L, D, ...D.near(clamp(b.t, 0, 0.999), (g + 0.5) / G)) });
    if (L.o.axis) { const T = Math.min(k.T * 0.75, B.h * 0.09); const t = String(D.rows[D.near(0.5, (g + 0.5) / G)[0]] || ''); if (t) k.text(B.x + T * 0.8, B.y + T * 1.6, k.fit(t, B.w * 0.4, T, 500), { s: T, w: 500, c: 'fg' }); }
  }
}

// ---- cenas de calor: seis desenhos de luz, cada um uma leitura diferente da tabela --------------------------------------------------------
// ordem da paleta: 0 quente, 1 laranja, 2 claro, 3 azul, 4 roxo, 5 escuro
const SCENES = {
  dots(L, D, B) {
    const [C, R] = [20, Math.max(5, Math.round((20 * B.h) / B.w))];
    const W = C + 4;
    const at = new Float32Array(W * (R + 4));
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      const [a, b] = [Math.abs(i - (C - 1) / 2) / (C / 2), Math.abs(j - (R - 1) / 2) / (R / 2)];
      const v = D.at(clamp(a, 0, 0.999), clamp(b, 0, 0.999), true) ?? 0;
      // três ilhas em cima e embaixo, duas colunas no meio, o resto quase apagado
      const isle = Math.max(1.15 * Math.exp(-((a / 0.33) ** 2.6) - (Math.abs(b - 0.76 + 0.35 * (a - 0.18) ** 2) / 0.33) ** 2), 0.72 * Math.exp(-(((a - 0.8) / 0.17) ** 2) - ((b - 0.74) / 0.3) ** 2), 0.72 * Math.exp(-(((a - 0.45) / 0.06) ** 2) - (b / 0.32) ** 4));
      at[(j + 2) * W + i + 2] = clamp(isle * (0.55 + 0.75 * v) * (0.72 + 0.5 * luck(Math.round(a * 20), Math.round(b * 13))) + 0.03 * wave(L, a + b), 0.07, 1);
    }
    return { order: [0, 0, 1, 2, 2, 3, 4, 5], px: 520, at: (x, y) => {
      const [gx, gy] = [x * C - 0.5, y * R - 0.5]; const [i0, j0] = [Math.round(gx), Math.round(gy)]; let halo = 1; let core = 0;
      for (let j = Math.max(0, j0 - 3); j <= Math.min(R - 1, j0 + 3); j++) for (let i = Math.max(0, i0 - 3); i <= Math.min(C - 1, i0 + 3); i++) {
        const w = at[(j + 2) * W + i + 2]; const d = Math.hypot(gx - i, gy - j);
        halo *= 1 - 0.94 * Math.min(1, w * 1.5) * Math.exp(-((d / (0.16 + 1.02 * w)) ** 1.8));
        const r0 = 0.05 + 0.6 * w ** 1.4; core = Math.max(core, (1 - step(r0 * 0.45, r0 * 1.2, d)) * (w > 0.24 ? 1 : 0.5));
      }
      return clamp(1 - (1 - halo) * 0.66 - core * 0.32 - (core > 0.9 && halo < 0.02 ? 0.08 : 0), 0, 1);
    } };
  },
  line(L, D, B) {
    const at = (x) => { const v = soft(D, x, 0.5); return 0.82 - 0.6 * (0.2 * v + 0.8 * x ** 1.5) + 0.16 * (rough(x * 5.5, 1, 5) - 0.5) * (0.5 + 0.6 * x) + 0.05 * (rough(x * 26, 2, 9) - 0.5) + 0.012 * wave(L, x); };
    const N = 640; const ys = Float32Array.from({ length: N + 1 }, (_, i) => at(i / N));
    const [red, amber, pale, , , night] = inks(L, [0, 1, 2, 3, 4, 5]);
    return { ramp: [night, tint(red, night, 0.35), red, amber, pale, tint(pale, night, 0.45), tint(night, pale, 0.08), night], px: 700, at: (x, y) => {
      const q = x * N; const i = Math.floor(q); const l = mix(ys[i], ys[Math.min(N, i + 1)], q - i); const d = y - l; const big = 0.16 + 1.1 * x ** 1.4;
      if (d < 0) return clamp(0.26 * Math.exp((d * 30) / big) + 0.34 * Math.exp((d * 260) / (0.4 + big)), 0, 0.57);
      const hot = 0.3 * Math.exp((-d * 30) / big) + 0.29 * Math.exp((-d * 7.5) / big);
      const foot = step(0.2, 0, 1 - y - 0.05 * (1 - x) - 0.06 * (lump(x * 16, 3, 2) - 0.5));
      return foot < 0.02 || hot > 0.09 ? clamp(hot, 0, 0.57) * (1 - 0.8 * foot) : 1 - 0.42 * foot;
    } };
  },
  tide(L, D, B) {
    const N = 480; const v = (x) => soft(D, x, 0.3) - 0.5;
    // desce fundo, volta e assenta: os quatro pontos vêm da leitura
    const knots = [[-0.03, -0.35], [0.075, 0.86 + 0.3 * v(0.1)], [0.175, 0.2 - 0.3 * v(0.3)], [0.62, 0.35 - 0.3 * v(0.6)], [1.03, 0.35 - 0.26 * v(0.95)]];
    const ys = Float32Array.from({ length: N + 1 }, (_, q) => { const x = q / N; const j = Math.max(0, knots.findIndex((k, z) => z && x <= k[0]) - 1); const [a, b] = [knots[j], knots[j + 1]]; const t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return mix(a[1], b[1], j === 2 ? 1 - (1 - t) ** 2.6 * (1 + 1.6 * t) : (1 - Math.cos(t * Math.PI)) / 2) + 0.012 * wave(L, x) * (1 - x); });
    const ratio = B.w / B.h;
    const [red, amber, pale, blue, purple, night] = inks(L, [0, 1, 2, 3, 4, 5]);
    const wine = tint(red, night, 0.62);
    const gap = (x, y, from, to, by) => {
      let d = 9;
      for (let j = Math.max(0, from); j < Math.min(N, to); j += by) {
        const j2 = Math.min(N, j + by); const [ax, ay, bx, by2] = [(j / N - x) * ratio, ys[j] - y, ((j2 - j) / N) * ratio, ys[j2] - ys[j]];
        const t = clamp(-(ax * bx + ay * by2) / (bx * bx + by2 * by2), 0, 1); const z = Math.hypot(ax + bx * t, ay + by2 * t); if (z < d) d = z;
      }
      return d;
    };
    const G = 72; const grid = new Float32Array((G + 1) ** 2);
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) grid[j * (G + 1) + i] = gap(i / G, j / G, 0, N, 8);
    const far0 = (x, y) => { const [u, v] = [clamp(x, 0, 0.9999) * G, clamp(y, 0, 0.9999) * G]; const [i, j] = [Math.floor(u), Math.floor(v)]; const o = j * (G + 1) + i; return mix(mix(grid[o], grid[o + 1], u - i), mix(grid[o + G + 1], grid[o + G + 2], u - i), v - j); };
    return { ramp: [red, tint(red, amber, 0.5), amber, pale, blue, purple, wine, tint(wine, night, 0.4)], px: 560, at: (x, y) => {
      const i = clamp(Math.round(x * N), 0, N);
      // longe da linha a distância muda devagar: lê da grade. Perto, mede de verdade.
      let d = far0(x, y);
      if (d < 0.09) d = gap(x, y, Math.floor((i - 48) / 4) * 4, i + 48, 4);
      const under = y > ys[clamp(i, 0, N)];
      const thin = 0.004 + 0.085 * Math.exp(-x * 4.4);
      const far = 1 - Math.exp(-d * (under ? 2.4 : 3.3));
      const side = 0.1 * Math.exp(-(((x - 1.04) / 0.2) ** 2) - ((y - 0.32) / 0.42) ** 2);
      return clamp(0.42 * (1 - Math.exp(-((d / thin) ** 1.3) * 0.7)) + 0.56 * far - side + 0.1 * (rough(x * 1.6, y * 1.4, 3) - 0.5) + (under ? 0.12 * step(0.5, 0.1, Math.abs(x - 0.5)) * step(0.4, 1, y) : 0), 0, 1);
    } };
  },
  roads(L, D, B) {
    const ratio = B.w / B.h;
    const fam = (m, n, sd, from) => Array.from({ length: n }, (_, i) => { const v = D.at((i + 0.5) / n, sd / 10) ?? 0; return { m, c: from + (i / n) * 2.05 + 0.1 * (luck(i, sd) - 0.5), v, from: luck(i, sd + 3) * 0.55 - 0.15, twin: luck(i, sd + 5) < 0.55 ? 0.035 + 0.03 * luck(i, sd + 6) : 0 }; });
    const lines = [...fam(0.56, 9, 3, -0.95), ...fam(-0.6, 6, 7, 0.32)];
    const norm = lines.map((l) => 1 / Math.hypot(1, l.m));
    const [red, amber, pale, blue, , night] = inks(L, [0, 1, 2, 3, 4, 5]);
    return { ramp: [night, tint(red, night, 0.72), tint(red, night, 0.15), red, tint(red, pale, 0.62), tint(pale, blue, 0.35), tint(pale, '#ffffff', 0.35)], px: 700, at: (x, y) => {
      let g = 0; let haze = 0; const warm = step(0.35, 1.25, x * 0.75 + y * 0.6);
      lines.forEach((l, i) => { const d0 = Math.abs(y - l.m * x * ratio * 0.62 - l.c) * norm[i]; const d = l.twin ? Math.min(d0, Math.abs(y - l.m * x * ratio * 0.62 - l.c - l.twin) * norm[i]) : d0; const run = step(l.from - 0.1, l.from + 0.4, l.m > 0 ? x : 1 - Math.abs(x - 0.6)) * (0.25 + 0.75 * l.v) * (1 + 0.14 * wave(L, l.c)); g = Math.max(g, run * (0.62 * Math.exp(-d * 190) + 0.4 * Math.exp(-d * 42))); haze += run * Math.exp(-d * 15) * (0.03 + 0.1 * warm); });
      return clamp(0.02 + g * (0.68 + 0.4 * warm) + haze * 0.8 + 0.5 * step(0.62, 1.15, x * 0.62 + y * 0.6) ** 1.6 * (0.7 + 0.5 * rough(x * 3, y * 3, 4)), 0, 1);
    } };
  },
  globe(L, D, B) {
    const v = clamp(D.at(0.5, 0.5) ?? 0.5, 0, 1); const ratio = B.w / B.h; const r0 = 0.5 + 0.08 * v; const spin = (L.t ?? 0) * TAU; const [cx, cy] = [0.5 * ratio, 0.4];
    const [red, amber, pale, blue, , night] = inks(L, [0, 1, 2, 3, 4, 5]);
    return { ramp: [tint(blue, night, 0.42), tint(blue, night, 0.12), tint(blue, pale, 0.3), tint(blue, pale, 0.65), pale, amber, red, tint(red, night, 0.25), tint(red, night, 0.75), night], px: 620, at: (x, y) => {
      const [a, b] = [(x * ratio - cx) / r0, (y - cy) / r0]; const r = Math.hypot(a, b); const low = step(-0.3, 0.95, b / Math.max(1, r));
      if (r < 1) { const z = Math.sqrt(1 - r * r); const lon = Math.atan2(a, z); const [sx, sy] = [2.6 * lon + 5 + 0.5 * Math.sin(spin), 3.1 * b + 4]; const val = soft(D, (lon / Math.PI + 1) / 2, (b + 1) / 2); const n = 0.75 * rough(sx, sy, 11) + 0.25 * rough(sx * 3.1, sy * 2.7, 4) + 0.12 * (val - 0.5); const land = 0.6 * step(0.52, 0.55, n); const rim = step(0.62 - 0.1 * low, 1, r) ** 1.7; return clamp(0.04 + 0.1 * r * r + 0.13 * land * (0.4 + 0.6 * z) + 0.05 * step(0.58, 0.6, n) + rim * (0.18 + 0.36 * low), 0, 0.62); }
      const far = (r - 1) * (11 - 8.2 * low * step(0.55, 1, y)); return clamp(0.62 + 0.38 * (1 - Math.exp(-far)) * 1.04 + (1 - low) * 0.3, 0, 1);
    } };
  },
  stack(L, D, B) {
    const ratio = B.w / B.h; const n = clamp(Math.round(L.o.levels), 2, 7); const at = Array.from({ length: n }, (_, i) => soft(D, (i + 0.5) / n, 0.5)); const H = 0.92 / (n + 0.1);
    const bowls = at.map((v, i) => ({ y: 0.2 + H * i, r: (0.17 + 0.09 * i) * (0.8 + 0.4 * v) * (1 + 0.02 * wave(L, i / n)), h: H * (i ? 0.66 : 0.8) }));
    const head = { y: 0.145, r: 0.062 };
    const [red, amber, pale, blue, purple, night] = inks(L, [0, 1, 2, 3, 4, 5]);
    const olive = tint(night, pale, 0.18);
    return { ramp: [olive, olive, red, tint(red, amber, 0.6), amber, pale, tint(pale, blue, 0.35), blue, purple, tint(purple, night, 0.3)], px: 620, at: (x, y) => {
      const a = Math.abs(x - 0.5) * ratio;
      const sky = 0.55 + 0.05 * y + 0.4 * Math.exp(-(((a / 0.5) ** 2) + ((y + 0.02) / 0.42) ** 2) * 1.15);
      let g = 0; let inside = -9;
      const hd = Math.hypot(a, y - head.y) - head.r; g = Math.exp(-Math.max(0, hd) * 42); inside = Math.max(inside, -hd);
      for (const { y: y0, r, h } of bowls) { const b = y - y0; if (b < 0) { const e2 = Math.hypot(Math.max(0, a - r), b); g = Math.max(g, Math.exp(-e2 * 30) * Math.exp(b * (a < r ? 190 : 60))); continue; } const f = Math.max(0.05, Math.hypot(a / r, b / h)); const e = ((f - 1) * f) / Math.hypot(a / (r * r), b / (h * h)); g = Math.max(g, Math.exp(-Math.max(0, e) * 30)); if (e < 0) inside = Math.max(inside, -e, 0); }
      if (inside >= 0) return clamp(0.24 - inside * 5, 0.02, 0.24);
      return mix(sky, 0.24, clamp(g, 0, 1));
    } };
  },
};
/** Média de uma vizinhança: a leitura vira curva, sem quina. */
function soft(D, u, v) { let t = 0; let n = 0; for (let i = -4; i <= 4; i++) { const w = Math.exp(-(i * i) / 7); t += w * (D.at(clamp(u + i * 0.022, 0, 0.999), clamp(v, 0, 0.999), true) ?? 0); n += w; } return t / n; }
/** Tamanho, inclinação, ondulação e o jeito da cor subir: por cima de qualquer cena de calor. Parado em zero, a cena sai como sempre. */
function heatLens(L, at, ratio) {
  const { zoom, tall, lean, density, thick, sheer } = L.o; const bands = Math.round(L.o.rills);
  if (zoom === 1 && tall === 1 && !lean && !density && thick === 1 && sheer === 1 && !bands) return at;
  const a = (-lean / 180) * Math.PI; const [ca, sa] = [Math.cos(a), Math.sin(a)]; const spin = (L.t ?? 0) * TAU;
  return (x, y) => {
    const [dx, dy] = [((x - 0.5) * ratio) / zoom, (y - 0.5) / (zoom * tall)];
    let [u, v] = [(dx * ca - dy * sa) / ratio + 0.5, dx * sa + dy * ca + 0.5];
    if (density) { u += density * 0.045 * Math.sin(v * 13 + spin) + density * 0.05 * (rough(u * 3, v * 3, 8) - 0.5); v += density * 0.045 * Math.sin(u * 11 + 2 + spin); }
    let q = at(u, v);
    if (!Number.isFinite(q)) q = at(clamp(u, 0, 0.999), clamp(v, 0, 0.999)); // fora da folha segue a beirada
    q = clamp(q, 0, 1);
    if (thick !== 1) q = q ** (1 / Math.max(0.05, thick));
    if (sheer !== 1) q = clamp((q - 0.45) * sheer + 0.45, 0, 1);
    return bands ? clamp((Math.floor(q * bands) + 0.5) / bands, 0, 1) : q;
  };
}
const heat = (kind) => (L) => {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const scene = SCENES[kind](L, D, P);
  L.push({ k: 'field', ...P, px: scene.px * 1.3, at: heatLens(L, scene.at, P.w / P.h), ramp: scene.ramp || inks(L, scene.order), solid: true, c: inks(L, [0])[0] });
  const [C, R] = [Math.min(16, D.C), Math.min(10, D.R)];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) L.push({ k: 'rect', x: P.x + (c / C) * P.w, y: P.y + (r / R) * P.h, w: P.w / C, h: P.h / R, c: 'bg', see: 0, ghost: true, tip: tell(L, D, ...D.near((c + 0.5) / C, (r + 0.5) / R)) });
  if (L.o.axis) { const T = k.T * 0.9; const n = Math.min(6, D.C); for (let i = 0; i < n; i++) { const t = String(D.cols[D.near((i + 0.5) / n, 0.5)[1]] || ''); if (t) k.text(P.x + ((i + 0.5) / n) * P.w, P.y + P.h - T * 0.9, k.fit(t, P.w / n - T, T, 600), { s: T, w: 600, al: 'c', c: '#ffffff' }); } }
};
export const heatdots = heat('dots');
export const heatline = heat('line');
export const heattide = heat('tide');
export const heatroads = heat('roads');
export const heatglobe = heat('globe');
export const heatstack = heat('stack');

// ---- semana em pontos: o tamanho do quadradinho é o valor, a cor é o pico, e o anel marca onde quase não há nada --------------------------
export function dotweek(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const R = clamp(Math.round(L.o.levels), 1, 14);
  const hours = Math.min(D.C, 48);
  const sub = clamp(Math.round(L.o.pieces), 1, 12);
  const rows = clamp(Math.round(L.o.rills), 2, 16);
  const T = Math.min(k.T * 0.78, P.w * 0.014);
  const m = P.w * 0.012;
  const lab = L.o.axis ? P.w * 0.085 : 0;
  const x0 = P.x + m + lab;
  const s = (P.w - m * 2 - lab) / (hours * sub);
  const rh = (P.h - m) / R;
  const cut = clamp(L.o.sheer, 0, 1);
  const grid = Math.min(s, (rh * 0.72) / rows);
  for (let r = 0; r < R; r++) {
    const v2 = (r + 0.5) / R;
    const y0 = P.y + m * 0.6 + r * rh + (L.o.axis ? T * 1.9 : rh * 0.12);
    if (L.o.axis) {
      const t = String(D.rows[D.near(0.5, v2)[0]] || '');
      if (t) k.text(x0 - T * 1.3, y0 + T * 0.5, k.fit(t, lab - T, T * 1.2, 400), { s: T * 1.2, w: 400, al: 'r', c: tint(onLight(L) ? '#222222' : '#d8d8d8', L.ground, 0.1) });
      for (let c = 0; c < hours; c += Math.max(1, Math.ceil((T * 2) / (s * sub)))) k.text(x0 + (c * sub + 0.5) * s, y0 - T * 0.7, k.fit(String(D.cols[c] || '').replace(/(h|:00)$/, ''), s * sub * 1.6, T * 0.8, 400), { s: T * 0.8, w: 400, al: 'c', c: tint(onLight(L) ? '#222222' : '#d8d8d8', L.ground, 0.4) });
    }
    const empty = [];
    for (let i = 0; i < hours * sub; i++) {
      const u = (i + 0.5) / (hours * sub);
      const v = clamp((D.at(u, v2, true) ?? 0) + 0.012 * wave(L, u), 0, 1);
      const p = clamp((v - cut + 0.03) / 0.13, 0, 1);
      for (let j = 0; j < rows; j++) {
        const n = luck(i * 13 + j, r * 7 + 3);
        const blot = lump(i * 0.62 + r * 11, j * 0.7 + r * 3, 5);
        const tip = tell(L, D, ...D.near(u, v2));
        const [cx, cy] = [x0 + (i + 0.5) * s, y0 + (j + 0.5) * grid];
        let q;
        if (p <= 0.02) { const near = clamp(v / Math.max(0.01, cut), 0, 1); if (n > 0.04 + 0.95 * near ** 5 + 0.7 * step(0.6, 0.72, lump(i * 0.12 + r * 5, r + j * 0.08, 8))) { if (j === rows >> 1) empty.push(i); continue; } q = 0.24; }
        else q = n > 0.972 ? 0.2 : 0.24 + 0.5 * ease(p) + (blot > 0.74 && n > 0.3 ? 0.24 * p : 0) + (p < 0.9 && n < 0.18 ? 0.25 : 0);
        const hot = clamp((v - cut) / Math.max(0.05, 1 - cut), 0, 1);
        const c = scale(L, p <= 0.02 ? 0.02 : clamp(0.24 + 0.36 * hot ** 1.6 + 2.2 * Math.max(0, 0.6 * lump(i * 0.11 + r * 17, j * 0.16, 9) + 0.4 * lump(i * 0.42 + r * 7, j * 0.5, 2) - 0.47) * hot - (blot > 0.74 ? 0.06 : 0), 0, 1));
        q *= grid * L.o.weight;
        L.push({ k: 'rect', x: cx - q / 2, y: cy - q / 2, w: q, h: q, c, ...solid, from: 'c', o: u * 0.7, tip });
      }
    }
    const M = Math.round(L.o.bend * (0.5 + luck(r, 4)));
    for (let e = 0; e < M && empty.length; e++) { const i = empty[Math.floor(luck(e, r + 21) * empty.length)]; L.push({ k: 'arc', x: x0 + (i + 0.5) * s, y: y0 + (Math.floor(luck(e, r + 9) * rows) + 0.5) * grid, r0: grid * 0.92, r1: grid * 1.45, a0: 0, a1: TAU, c: tint(onLight(L) ? '#444444' : '#a8a8a8', L.ground, 0.05), ...solid, o: 0.75, tip: tell(L, D, ...D.near((i + 0.5) / (hours * sub), v2)) }); }
  }
}

// ---- cubo de pixels: réguas e letras em ponto no alto, e um cubo de colunas penduradas num tampo ------------------------------------------
export function ledcube(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const G = clamp(Math.round(L.o.rills), 60, 190);
  const s = P.w / G;
  const z = G / 126;
  const H = Math.floor(P.h / s);
  const fit = Math.min(1.25, H / (222 * z));
  const n = L.colors?.length || 1;
  const white = hex(L, n - 1);
  const Y = (j) => Math.round(j * z * fit);
  const X = (i) => Math.round(i * z);
  const cells = new Map();
  const put = (i, j, c, big, tip) => { i = Math.round(i); j = Math.round(j); if (i < 0 || j < 0 || i >= G || j >= H) return; cells.set(j * G + i, [c, big, tip]); };
  // réguas: o cursor para no valor
  const M = 9;
  for (let e = 0; e < M; e++) { const u = (e + 0.5) / M; const v = D.at(u, 0.5) ?? 0; const x = X(5 + e * 6.6 + (e % 3) * 1.4); const tip = tell(L, D, ...D.near(u, 0.5)); const y = Y(44) - (Y(44) - Y(5)) * v; const bare = e % 4 === 2; if (!bare) for (let j = Y(3); j <= Y(45); j++) put(x, j, white, 0.5, tip); for (const [a, b] of [[-1, 0], [0, -1], [0, 0], [0, 1], [1, 0], [-1, 1]]) put(x + a, y + b, white, 0.62, tip); }
  // letras montadas em bloco de pontos, com uma coluna de cor
  const word = String(D.rows[0] || D.cols[0] || '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2);
  const F = fiveCells(word || 'KA');
  const q = Math.max(2, Math.min(Math.floor((G - X(66)) / Math.max(1, F.w)), Math.floor((Y(45) - Y(3)) / 5)));
  for (const [cx, cy] of F.cells) for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) { const col = Math.floor((cx * q + a) / 5); const i = X(66) + cx * q + a; const j = Y(3) + cy * q + b; const hot = col % 5 === 3; const v = D.at(clamp((cx + 0.5) / F.w, 0, 0.999), (cy + b / q) / 5) ?? 0; put(i, j, hot && v > 0.35 ? hex(L, Math.floor((cy * q + b) / 4) % n) : white, hot && v > 0.35 ? 0.92 : 0.56, tell(L, D, ...D.near(clamp((cx + 0.5) / F.w, 0, 0.999), (cy + b / q) / 5))); }
  // o corpo: colunas penduradas, cada casa da tabela um bloco
  const C = clamp(Math.round(L.o.levels), 4, 30);
  const cube = L.o.tall;
  const [left, right] = [X(12), X(107)];
  const low = (u) => { const p = [[0, 126], [0.1, 142], [0.2, 176], [0.36, 194], [0.5, 201], [0.66, 192], [0.8, 180], [1, 170]]; for (let i = 1; i < p.length; i++) if (u <= p[i][0]) return mix(p[i - 1][1], p[i][1], (u - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return 170; };
  const topAt = (u) => 104 + 8 * Math.sin(u * Math.PI) - (u < 0.16 ? 0 : 0);
  for (let i = left; i < right; i++) {
    const u = (i - left) / (right - left);
    const c = Math.min(C - 1, Math.floor(u * C)); const uc = (c + 0.5) / C; const within = (u * C) % 1;
    const y0 = topAt(uc); const y1 = y0 + (low(uc) - y0) * cube;
    const lean = (uc < 0.5 ? 1 : -1) * within * 1.8;
    const mid = c === Math.floor(C * 0.42);
    let j = Y(y0 + lean + 5 * luck(c, 2)); let b = 0;
    const end = Math.min(H - 1, Y(y1 + lean));
    while (j < end) {
      const h = Math.max(2, Y(5 + 8 * luck(c, b + 4)));
      const vv = clamp((j - Y(y0)) / Math.max(1, end - Y(y0)), 0, 0.999);
      const v = D.at(uc, vv) ?? 0; const g = 0.55 * v + 0.45 * luck(c * 3, b + 11);
      const tip = tell(L, D, ...D.near(uc, vv));
      const pick = luck(c * 5 + b, 17); const hue = hex(L, pick < 0.3 ? 0 : pick < 0.5 ? 1 : pick < 0.86 ? 2 : 3);
      const gap = within > 0.86;
      for (let e = 0; e < h && j + e < end; e++) {
        const row = j + e;
        if (mid) { const bow = Math.abs(within - 0.5) * 2; if (row % 5 === 0 && bow < 0.92) put(i, row + Math.round(bow * bow * 1.6), white, 0.6, tip); else if (row % 5 === 2) put(i, row, tint(hex(L, 2), L.ground, 0.45), 0.5, tip); }
        else if (gap) { if (g > 0.6 && row % 2) put(i, row, tint(hue, L.ground, 0.5), 0.45, tip); }
        else if (g > 0.62) { const cut = luck(row * 3, c + 5); if (within > 0.72 && cut < 0.4) continue; put(i + (cut > 0.8 ? 1 : 0), row, cut < 0.14 ? tint(hue, '#ffffff', 0.3) : hue, luck(c + b, Math.floor(e / 3) + Math.floor(within * 3)) < 0.22 ? 0.6 : 1.04, tip); }
        else if (g > 0.5) put(i, row, pick < 0.5 ? white : hex(L, 3), 0.6, tip);
        else if (g > 0.36) put(i, row, tint(hue, L.ground, 0.28), 0.56, tip);
        else if (g > 0.2 ? row % 3 !== 0 : row % 4 === 0) put(i, row, tint(hex(L, 2), L.ground, 0.42), 0.56, tip);
      }
      j += h; b += 1;
    }
  }
  // o tampo: folha fina vista de lado, ondulada pelo valor
  const [A, B, E, F2] = [[28, 95], [63, 86], [121, 100], [80, 109]];
  const N = Math.round(130 * z);
  for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) { const [u, v] = [a / N, b / N]; const x = mix(mix(A[0], B[0], u), mix(F2[0], E[0], u), v); const w = D.at(clamp(u, 0, 0.999), clamp(v, 0, 0.999), true) ?? 0; const y = mix(mix(A[1], B[1], u), mix(F2[1], E[1], u), v) + 1.5 * Math.sin(v * 7 + u * 4 + 0.4 * wave(L, 0)) + 1.1 * Math.sin(u * 9 - v * 3) - 3 * (w - 0.5); put(X(x), Y(y), white, 0.6, tell(L, D, ...D.near(clamp(u, 0, 0.999), clamp(v, 0, 0.999)))); }
  for (const [key, [c, big, tip]] of cells) { const [i, j] = [key % G, Math.floor(key / G)]; const w = s * Math.min(1.04, big * (big > 1 ? 1 : L.o.weight)); L.push({ k: 'rect', x: P.x + (i + 0.5) * s - w / 2, y: P.y + (j + 0.5) * s - w / 2, w, h: w, c, ...solid, o: (j / H) * 0.7, tip }); }
  if (L.o.axis) {
    const T = P.w * 0.095; const small = P.w * 0.024;
    const names = [0, 0.4, 0.75].map((v) => String(D.rows[D.near(0, v)[0]] || '')).filter(Boolean);
    names.forEach((t, i) => k.text(P.x + P.w * 0.03, P.y + P.h - T * (0.4 + (names.length - 1 - i)), k.fit(t, P.w * 0.62, T, 300), { s: T, w: 300, c: 'fg' }));
    [0, 0.5, 0.9].forEach((u, i) => k.text(P.x + P.w * 0.05, P.y + P.h * 0.4 + i * small * 1.3, String(D.cols[D.near(u, 0)[1]] || ''), { s: small, w: 400, c: 'fg' }));
    k.text(P.x + P.w * 0.05, P.y + P.h * 0.252, k.fit(`${D.cols[0]} ${D.cols[D.C - 1]}`, P.w * 0.4, small, 400), { s: small, w: 400, c: 'fg' });
  }
}

// ---- pincelada: o traço sobe até cada valor, por cima de uma colagem com os nomes e os números -------------------------------------------
export function brushover(L) {
  const S = whole(L, clamp(Math.round(L.o.levels), 2, 12), 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [W, H] = [P.w, P.h];
  const s = Math.min(W, H);
  const [red, yellow, blue, pink, dark] = [0, 1, 2, 3, 4].map((i) => full(L, i));
  const pale = tint(blue, '#ffffff', 0.55);
  const ax = (u) => P.x + clamp(u, 0, 1) * W; const ay = (u) => P.y + clamp(u, 0, 1) * H;
  const put = (u, w, a, b, c, more) => { const [x0, y0, x1, y1] = [ax(u), ay(w), ax(u + a), ay(w + b)]; if (x1 > x0 && y1 > y0) L.push({ k: 'rect', x: x0, y: y0, w: x1 - x0 + 0.4 * L.u, h: y1 - y0 + 0.4 * L.u, c, ...solid, ...more }); };
  const word = (t, u, w, size, c, more) => t && k.text(ax(u), ay(w), k.fit(String(t), W * (more?.max || 0.3), size * s, 500), { s: size * s, w: 500, c, ...more });
  put(0, 0, 1, 1, yellow);
  put(0, 0.23, 0.35, 0.28, dark);
  // camuflagem: manchas lisas, esticadas pro lado
  const camo = (u, w, a, b, seed, flip) => { const [A, B] = [64, Math.max(12, Math.round((64 * b * H) / (a * W)))]; const lay = (t, c, sd, bias) => { const at = Array.from({ length: A * B }, (_, i) => { const [x, y] = [(i % A) / (A - 1), Math.floor(i / A) / (B - 1)]; const X = flip ? 1 - x : x; return rough(x * 5 * (a * W) / (b * H) * 0.42 + sd, y * 4.4 + sd + 0.6 * rough(x * 6, y * 3, sd), sd) + bias * (X - 0.5) - 0.18 * step(0.12, 0, Math.min(y, 1 - y)) * 0; }); const loops = contour(at, A, B, t); if (loops.length) L.push({ k: 'loops', p: loops.map((l) => l.map(([x, y]) => [P.x + (u + (x / (A - 1)) * a) * W, P.y + (w + (y / (B - 1)) * b) * H])), c, ...solid }); }; lay(0.49, dark, seed, 0.3); lay(0.585, blue, seed + 5, 0.36); lay(0.66, pink, seed + 9, 0.42); };
  camo(0.02, 0.03, 0.23, 0.22, 3); put(0, 0.26, 0.25, 0.24, dark);
  camo(0.57, 0.75, 0.43, 0.25, 8);
  // rosa em degradê com a pilha de folhas: uma folha por item
  L.push({ k: 'field', x: ax(0.25), y: ay(0), w: W * 0.315, h: H * 0.245, px: 200, ramp: [pink, tint(pink, '#ffffff', 0.45)], at: (x, y) => 0.55 * x + 0.35 * y + 0.16 * luck(x * 900, y * 700), solid: true, c: pink });
  const stack = (u, w, z, m, up) => { for (let i = m - 1; i >= 0; i--) { const [x, y] = [ax(u) + i * z * 0.05 * s, ay(w) + (up ? -1 : 1) * i * z * 0.13 * s]; const a = z * s; const sk = -0.14 * a; const p = [[x - sk, y], [x + a - sk, y], [x + a + sk * 0.3, y + a], [x + sk * 0.3, y + a]]; const c = tint(tint(red, pink, 0.55), '#ffffff', 0.72 - 0.62 * (i / Math.max(1, m - 1))); L.push({ k: 'poly', p, c, ...solid }); L.push({ k: 'line', p: [...p, p[0]], w: 1.1 * L.u, c: tint(dark, c, 0.2), ...solid }); } };
  put(0.345, 0.245, 0.22, 0.42, yellow);
  for (let i = 0; i < 9; i++) { const d = q[i % n]; const y = P.y + H * (0.262 + i * 0.03); const x0 = ax(i % 2 ? 0.345 : 0.36 + 0.08 * (1 - d)); const x1 = ax(0.36 + 0.2 * (0.35 + 0.65 * d)); L.push({ k: 'poly', p: [[x0, y], [x1, y + 0.003 * H], [x1, y + 0.013 * H], [x0, y + 0.006 * H]], c: tint(blue, dark, 0.35), ...solid, tip: S.tip(i % n) }); }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 26; i++) { const x = ax(0.27 + i * 0.0062); const y = ay(0.6 + j * 0.034); L.push({ k: 'line', p: [[x, y + 0.02 * H], [x + 0.004 * W, y]], w: 0.0026 * W, c: dark, ...solid }); }
  L.push({ k: 'field', x: ax(0), y: ay(0.5), w: W * 0.285, h: H * 0.5, px: 220, ramp: [blue, pale, tint(blue, '#ffffff', 0.8)], at: (x, y) => 0.42 + 0.5 * x * (1 - y) + 0.12 * luck(x * 900, y * 700), solid: true, c: blue });
  stack(0.42, 0.04, 0.17, Math.min(n + 2, 9), true);
  put(0.425, 0.66, 0.14, 0.34, dark);
  stack(0.255, 0.7, 0.185, Math.min(n + 2, 9), false);
  // o maior número, em rosa, no lugar da figura
  put(0.565, 0, 0.145, 0.75, dark); put(0.565, 0, 0.145, 0.75, pink, {});
  const best = v.indexOf(Math.max(...v));
  k.text(ax(0.6375), ay(0.42), k.fit(L.fmt(v[best]), W * 0.135, s * 0.3, 700), { s: s * 0.3, w: 700, al: 'c', c: yellow }); for (let i = 0; i < 26; i++) { const y = ay(0.02 + i * 0.027); L.push({ k: 'line', p: [[ax(0.57), y], [ax(0.57 + 0.034 * (0.4 + 0.6 * luck(i, 2))), y + 0.02 * H]], w: 1.3 * L.u, c: yellow, ...solid }); }
  put(0.71, 0.295, 0.29, 0.455, dark);
  // palavras da tabela, grandes, empilhadas e às vezes viradas
  const A = L.o.values !== false || L.o.axis;
  if (L.o.axis || A) {
    const nm = (i) => names[((i % n) + n) % n];
    word(nm(0), 0.002, 0.585, 0.082, dark, { max: 0.27 }); word(nm(1), 0.002, 0.655, 0.082, dark, { max: 0.27 }); word(L.fmt(v[1 % n]), 0.004, 0.71, 0.03, dark);
    word(nm(2), 0.002, 0.825, 0.092, dark, { max: 0.245 }); word(nm(3), 0.002, 0.895, 0.092, dark, { max: 0.245 }); word(nm(0), 0.002, 0.985, 0.082, dark, { max: 0.245 });
    word(nm(n - 1), 0.72, 0.065, 0.075, dark, { max: 0.2 }); word(nm(n - 2), 0.72, 0.13, 0.075, dark, { max: 0.2 }); word(nm(1), 0.72, 0.225, 0.08, dark, { max: 0.17 }); word(nm(0), 0.72, 0.285, 0.08, dark, { max: 0.17 });
    word(L.fmt(v[best]), 0.9, 0.29, 0.3, dark, { w: 700, max: 0.1 });
    word(nm(best), 0.9, 0.67, 0.034, yellow, { max: 0.095 }); word(L.fmt(v[best]), 0.9, 0.71, 0.034, yellow); word(names[0], 0.006, 0.03, 0.024, dark, { max: 0.1 }); word(L.fmt(v[0]), 0.03, 0.055, 0.024, dark);
  }
  // a pincelada
  const thick = 0.158 * H * L.o.weight;
  const [bx, by] = [0.15, 0.71];
  const pitch = (0.79 - bx) / n;
  const slope = 0.42 * L.o.bend;
  const pts = [];
  q.forEach((d, i) => { const up = 0.17 + 0.29 * d + 0.012 * wave(L, i / n); const b = bx + pitch * (i + 0.12); pts.push([b, by + 0.01 * (luck(i, 3) - 0.5)], [b + up * slope * (H / W) * 1.78 + 0.018, by - up]); });
  pts.push([bx + pitch * (n + 0.02), by]);
  const xy = pts.map(([u, w]) => [P.x + u * W, P.y + w * H]);
  const at = (i) => xy[clamp(i, 0, xy.length - 1)];
  const path = [];
  for (let i = 0; i < xy.length - 1; i++) for (let e = 0; e <= 16; e++) { const t = e / 16; const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; const z = 0.72; path.push([0, 1].map((g) => { const [m0, m1] = [(c[g] - a[g]) * 0.5 * z * (g ? 0.35 : 1), (d[g] - b[g]) * 0.5 * z * (g ? 0.35 : 1)]; const [t2, t3] = [t * t, t * t * t]; return (2 * t3 - 3 * t2 + 1) * b[g] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[g] + (t3 - t2) * m1; })); }
  L.push({ k: 'line', p: path, w: thick, c: red, ...solid, from: 'l', o: 0.35 });
  q.forEach((_, i) => L.push({ k: 'dot', x: xy[i * 2 + 1][0], y: xy[i * 2 + 1][1], r: thick * 0.499, c: red, ...solid, o: 0.35 + wait(i, n) * 0.4, tip: S.tip(i) }));
  // o pingo solto, em cima do menor
  const least = q.indexOf(Math.min(...q)); const [dx, dy] = xy[least * 2 + 1]; if (dy - thick * 1.3 > P.y) L.push({ k: 'line', p: [[dx - thick * 0.02, dy - thick * 0.86], [dx + thick * 0.42, dy - thick * 1.14]], w: thick * 0.5, c: red, ...solid, o: 0.7, tip: S.tip(least) });
  // xadrez que come a borda, por cima de tudo
  const px = W / clamp(Math.round(L.o.rills), 30, 140);
  const chess = (u, w, a, b, seed) => { const [I, J] = [Math.round((a * W) / px), Math.round((b * H) / px)]; for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const f = rough((i / I) * 3.4 + seed, (j / J) * 3 + seed, seed) + 0.34 * (1 - 2 * Math.abs(j / J - 0.62)) - 0.2 * step(0.15, 0, Math.min(i / I, 1 - i / I)); if (f < 0.56) continue; const edge = f < 0.66; const odd = (i + j) % 2; if (edge && !odd) continue; if (!edge && luck(i, j + seed) < 0.1) continue; L.push({ k: 'rect', x: ax(u) + i * px, y: ay(w) + j * px, w: px + 0.3 * L.u, h: px + 0.3 * L.u, c: luck(i * 3, j + seed) < 0.05 ? red : odd ? yellow : pale, ...solid, o: 0.8 }); } };
  chess(0.01, 0.24, 0.3, 0.27, 4); chess(0.71, 0.3, 0.29, 0.45, 9); chess(0.4, 0.84, 0.2, 0.16, 13);
}
