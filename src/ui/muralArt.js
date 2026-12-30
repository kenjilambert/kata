// As artes do mural: uma por aba, desenhadas em quadrados. Usadas na abertura
// (ui/opening.js) e na página de apresentação (sobre/pagina.js).
export const K = '#0a0a0a';
export const C = '#f1eec0';
export const R = '#ea4530';
export const B = '#3aa1d8';
// [fundo, tintas]: a tinta nunca repete o fundo
export const INKS = [[K, [R, C, B]], [C, [K, R, B]], [R, [C, K, C]], [B, [K, C, K]], [K, [B, R, C]], [K, [C, B, R]]];
const LETTERS = {
  K: ['10001', '10010', '11100', '10010', '10001'],
  A: ['01110', '10001', '11111', '10001', '10001'],
  T: ['11111', '00100', '00100', '00100', '00100'],
};

export const hash = (a, b, c = 0) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// forma n dentro do quadrado (x, y, s); k encolhe a partir do centro
export function shape(g, n, x, y, s, k = 1) {
  const m = (s * (1 - k)) / 2;
  x += m;
  y += m;
  s *= k;
  if (s < 0.4) return;
  g.beginPath();
  // o quadrado cheio passa um fio da borda: colado em outro, não sobra linha no meio
  if (n === 0) g.rect(x, y, s + (k === 1 ? 0.4 : 0), s + (k === 1 ? 0.4 : 0));
  else if (n === 1) g.arc(x + s / 2, y + s / 2, s / 2, 0, 7);
  else if (n === 2) (g.moveTo(x + s / 2, y), g.lineTo(x + s, y + s / 2), g.lineTo(x + s / 2, y + s), g.lineTo(x, y + s / 2));
  else if (n === 3) (g.moveTo(x, y), g.lineTo(x + s, y + s), g.lineTo(x, y + s));
  else if (n === 4) (g.moveTo(x, y), g.lineTo(x + s, y), g.lineTo(x + s, y + s));
  else if (n === 5) (g.moveTo(x, y), g.arc(x, y, s, 0, Math.PI / 2));
  else (g.moveTo(x + s, y + s), g.arc(x + s, y + s, s, Math.PI, Math.PI * 1.5));
  g.fill();
}

// uma arte por aba; c: { col, row, seed, inks }, t em segundos
export const ART = {
  'grid-icons'(g, s, c, t) {
    const h = s / 2;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = c.inks[(i + ((t * 0.6 + c.seed * 4) | 0)) % 3];
      shape(g, 1 + ((hash(i, c.id) * 6) | 0), (i % 2) * h, (i >> 1) * h, h);
    }
  },
  mosaic(g, s, c, t) {
    const n = 5;
    const h = s / n;
    for (let i = 0; i < n * n; i++) {
      const v = hash(i, c.id, (t * 0.5 + hash(i, 9) * 3) | 0);
      if (v < 0.35) continue;
      g.fillStyle = c.inks[(v * 97) % 3 | 0];
      shape(g, (v * 61) % 7 | 0, (i % n) * h, ((i / n) | 0) * h, h);
    }
  },
  texture(g, s, c, t) {
    const n = 11;
    const h = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = c.col + x / n;
        const v = c.row + y / n;
        const k = 0.5 + 0.5 * Math.sin(u * 2.3 + Math.sin(v * 2.1 + t * 0.7) * 1.6 + t * 0.5);
        g.fillStyle = c.inks[k > 0.62 ? 0 : 1];
        shape(g, 1, x * h, y * h, h, 0.2 + k * 0.75);
      }
  },
  object(g, s, c, t) {
    const a = t * 0.5 + c.seed * 6;
    const q = s * 0.34;
    const p = (x, y, z) => {
      const X = x * Math.cos(a) - z * Math.sin(a);
      const Z = x * Math.sin(a) + z * Math.cos(a);
      return [s / 2 + X * q, s / 2 + (y * 0.86 + Z * 0.42) * q];
    };
    const face = (ink, at) => {
      g.fillStyle = ink;
      for (let i = 0; i < 9; i++) {
        const u = -1 + (i % 3) * 0.667 + 0.04;
        const v = -1 + ((i / 3) | 0) * 0.667 + 0.04;
        const e = 0.587;
        g.beginPath();
        for (const [du, dv] of [[0, 0], [e, 0], [e, e], [0, e]]) g.lineTo(...at(u + du, v + dv));
        g.fill();
      }
    };
    // só as faces viradas pra frente
    for (let i = 0; i < 4; i++) {
      const cs = [[0, 1], [1, 0], [0, -1], [-1, 0]][i];
      if (cs[1] * Math.sin(a) + cs[0] * Math.cos(a) <= 0.02) continue;
      face(c.inks[i % 2], (u, v) => p(cs[1] * 1 + cs[0] * u, v, cs[0] * 1 - cs[1] * u));
    }
    face(c.inks[2], (u, v) => p(u, -1, v));
  },
  gradient(g, s, c, t) {
    const n = 7;
    const h = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x / n - 0.5 - Math.sin(t * 0.6 + c.seed * 6) * 0.3, y / n - 0.5 - Math.cos(t * 0.5) * 0.3);
        const k = Math.max(0.12, 1 - d * 1.25);
        g.fillStyle = c.inks[k > 0.72 ? 0 : k > 0.45 ? 1 : 2];
        shape(g, (x + y) % 2 ? 2 : 0, x * h, y * h, h, k);
      }
  },
  data(g, s, c, t) {
    const n = 6;
    const h = s / n;
    for (let x = 0; x < n; x++) {
      const v = 0.5 + 0.5 * Math.sin(t * 0.8 + c.seed * 9 + x * 0.9);
      const full = 1 + Math.round(v * (n - 1));
      for (let y = 0; y < full; y++) {
        g.fillStyle = c.inks[y === full - 1 ? 0 : 1 + ((x + y) % 2)];
        shape(g, y === full - 1 ? 1 : 0, x * h, s - (y + 1) * h, h);
      }
    }
  },
  illusion(g, s, c, t) {
    const f = (t * 0.22 + c.seed) % 1;
    for (let i = 0; i < 8; i++) {
      const k = 1.5 * Math.pow(0.72, i - f);
      g.save();
      g.translate(s / 2, s / 2);
      g.rotate((i - f) * 0.32);
      g.fillStyle = (i + ((t * 0.22 + c.seed) | 0)) % 2 ? c.bg : c.inks[(i >> 1) % 3];
      shape(g, i % 4 < 2 ? 0 : 1, (-s * k) / 2, (-s * k) / 2, s * k);
      g.restore();
    }
  },
  type(g, s, c, t) {
    const m = LETTERS['KATA'[(c.col + c.row) % 4]];
    const h = s / 7;
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++) {
        if (m[y][x] === '0') continue;
        const v = hash(x + y * 5, c.id, (t * 0.7 + hash(x, y) * 2) | 0);
        g.fillStyle = c.inks[(v * 31) % 3 | 0];
        shape(g, (v * 17) % 5 | 0, (x + 1) * h, (y + 1) * h, h);
      }
  },
  sound(g, s, c, t) {
    const n = 6;
    const h = s / n;
    for (let x = 0; x < n; x++) {
      const u = c.col * n + x;
      const top = 1 + (0.5 + 0.5 * Math.sin(u * 0.8 + t * 3) * Math.sin(u * 0.31 - t * 1.7)) * (n - 1);
      for (let y = 0; y < top; y++) {
        g.fillStyle = c.inks[y < 2 ? 0 : y < 4 ? 1 : 2];
        shape(g, (hash(x, y, c.id) * 3) | 0, x * h, s - (y + 1) * h, h, Math.min(1, top - y));
      }
    }
  },
  studio(g, s, c, t) {
    const n = 6;
    for (let i = -1; i <= n; i++) {
      g.fillStyle = c.inks[(i + 3) % 3];
      g.beginPath();
      for (let x = 0; x <= 12; x++) {
        const u = x / 12;
        g.lineTo(u * s, ((i + 0.5 + 0.7 * Math.sin(u * 5 + t + i * 0.5 + c.seed * 6)) * s) / n);
      }
      for (let x = 12; x >= 0; x--) {
        const u = x / 12;
        g.lineTo(u * s, ((i + 1.05 + 0.7 * Math.sin(u * 5.4 + t + i * 0.5 + c.seed * 6)) * s) / n);
      }
      g.fill();
    }
  },
};
