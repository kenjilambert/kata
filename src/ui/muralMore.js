// Mais artes pro mural, mostrando o que cada aba faz de melhor: gráfico em
// raios, cubos, vinil, tricô, tinta vazando, halftone, letra em camadas.
// Mesmo contrato do muralArt.js: (g, s, c, t), só as cores de c.bg e c.inks.
import { ART, INKS, hash, shape } from './muralArt.js';

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
// onda suave de 0 a 1, diferente em cada quadrado
const wave = (c, u, v, t) => 0.5 + 0.25 * sin(u * 2.1 + t * 0.6 + c.seed * 7) + 0.25 * sin(v * 2.7 - t * 0.43 + u * 1.1 + c.seed * 3);
const disc = (g, x, y, r) => (g.beginPath(), g.arc(x, y, Math.max(0, r), 0, TAU), g.fill());
const poly = (g, ...p) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.fill();
};
// anda em passos: fica parado, e vira de uma vez
const step = (x) => Math.floor(x) + Math.min(1, (x % 1) * 4) ** 2 * (3 - 2 * Math.min(1, (x % 1) * 4));
// a terceira cor de um objeto com volume: nunca a do fundo nem as duas que ele já usa
const third = (c, ...has) => ['#f1eec0', '#ea4530', '#3aa1d8', '#0a0a0a'].find((k) => k !== c.bg && !has.includes(k));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const FONT = (px) => `700 ${px}px "Space Grotesk", sans-serif`;

export const MORE = [
  // gráfico em raios
  ['data', (g, s, c, t) => {
    const n = 48;
    const m = s / 2;
    g.lineWidth = s * 0.017;
    for (let i = 0; i < n; i++) {
      const v = 0.25 + 0.75 * Math.abs(sin(i * 0.52 + c.seed * 20) * cos(i * 0.21 + t * 0.5));
      const a = (i / n) * TAU + t * 0.08;
      const r = s * (0.13 + v * 0.31);
      g.strokeStyle = g.fillStyle = c.inks[v > 0.72 ? 0 : v > 0.48 ? 1 : 2];
      g.beginPath();
      g.moveTo(m + cos(a) * s * 0.11, m + sin(a) * s * 0.11);
      g.lineTo(m + cos(a) * r, m + sin(a) * r);
      g.stroke();
      disc(g, m + cos(a) * r, m + sin(a) * r, s * 0.014);
    }
  }],
  // letra em camadas
  ['type', (g, s, c, t) => {
    const ch = 'KATA&R2かG'[(hash(c.id, c.turn) * 9) | 0];
    g.font = FONT(s * (ch === 'か' ? 0.7 : 0.86));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = 9;
    const dx = sin(t * 0.7 + c.seed * 6) * s * 0.022;
    const dy = s * 0.018;
    for (let i = n; i >= 0; i--) {
      g.fillStyle = i === 0 ? c.inks[0] : i % 2 ? c.inks[1] : c.bg;
      g.fillText(ch, s / 2 + (i - n / 2) * dx, s * 0.54 + (i - n / 2) * dy);
    }
  }],
  // cubos de frente
  ['illusion', (g, s, c, t) => {
    const w = s / 3;
    const h = w * 0.577;
    const top = c.inks.find((k) => k === '#f1eec0') || c.inks[0];
    const rest = c.inks.filter((k) => k !== top);
    for (let y = -1; y < 7; y++)
      for (let x = -1; x < 4; x++) {
        const X = (x + (y & 1 ? 0.5 : 0) + 0.5) * w;
        const Y = y * h * 1.5 + s * 0.06 - wave(c, x * 0.9, y * 0.7, t * 1.6) * h * 0.9 + h * 0.5;
        g.fillStyle = rest[0];
        poly(g, X - w / 2, Y, X, Y + h / 2, X, Y + h * 2.4, X - w / 2, Y + h * 1.9);
        g.fillStyle = rest[1] === rest[0] || !rest[1] ? c.bg : rest[1];
        poly(g, X + w / 2, Y, X, Y + h / 2, X, Y + h * 2.4, X + w / 2, Y + h * 1.9);
        g.fillStyle = top;
        poly(g, X, Y - h / 2, X + w / 2 + 0.3, Y, X, Y + h / 2, X - w / 2 - 0.3, Y);
      }
  }],
  // disco de vinil
  ['sound', (g, s, c, t) => {
    const m = s / 2;
    g.fillStyle = c.inks[1];
    disc(g, m, m, s * 0.45);
    g.lineWidth = s * 0.012;
    for (let i = 0; i < 9; i++) {
      const r = s * (0.19 + i * 0.027);
      const a = t * 1.8 + i * 0.22;
      const len = 0.5 + 1.5 * Math.abs(sin(t * 2.6 + i * 0.8 + c.seed * 9));
      g.strokeStyle = c.bg;
      g.beginPath();
      g.arc(m, m, r, 0, TAU);
      g.stroke();
      g.strokeStyle = c.inks[0];
      for (const o of [0, Math.PI]) (g.beginPath(), g.arc(m, m, r, a + o, a + o + len), g.stroke());
    }
    g.fillStyle = c.inks[0];
    disc(g, m, m, s * 0.15);
    g.fillStyle = c.bg;
    g.save();
    g.translate(m, m);
    g.rotate(t * 1.8);
    shape(g, 3, -s * 0.085, -s * 0.085, s * 0.17);
    g.restore();
  }],
  // tricô
  ['studio', (g, s, c, t) => {
    const n = 12;
    const w = s / n;
    for (let y = -1; y < 14; y++)
      for (let x = 0; x < n; x++) {
        const u = Math.abs(x - 5.5);
        const v = (y + step(t * 0.5) * 1) % 12;
        const d = u + Math.abs(((v + 12) % 12) - 6);
        g.fillStyle = d < 2.6 ? c.inks[2] : d < 4.6 ? c.inks[0] : d < 6.1 ? c.inks[1] : d < 7.1 ? c.inks[0] : c.inks[1];
        const X = x * w;
        const Y = y * w * 0.92;
        poly(g, X + w * 0.06, Y, X + w * 0.5, Y + w * 0.5, X + w * 0.5, Y + w * 1.02, X + w * 0.06, Y + w * 0.56);
        poly(g, X + w * 0.94, Y, X + w * 0.54, Y + w * 0.5, X + w * 0.54, Y + w * 1.02, X + w * 0.94, Y + w * 0.56);
      }
  }],
  // halftone de duas tintas fora de registro
  ['texture', (g, s, c, t) => {
    const n = 15;
    const h = s / n;
    for (let k = 0; k < 2; k++) {
      g.fillStyle = c.inks[k];
      const ox = k ? sin(t * 0.8) * h * 0.5 : 0;
      for (let y = -1; y <= n; y++)
        for (let x = -1; x <= n; x++) {
          const v = k ? 1 - wave(c, x / 5, y / 5, t) : wave(c, x / 5, y / 5, t);
          disc(g, (x + (y & 1 ? 0.5 : 0) + 0.5) * h + ox, (y + 0.5) * h, h * 0.66 * Math.max(0, v * 1.5 - 0.45));
        }
    }
  }],
  // canais de vidro
  ['gradient', (g, s, c, t) => {
    const n = 7;
    const w = s / n;
    for (let i = 0; i < n; i++) {
      const at = 0.5 + 0.38 * sin(i * 0.62 + t * 0.7 + c.seed * 8);
      const q = g.createLinearGradient(0, 0, 0, s);
      q.addColorStop(0, c.bg);
      q.addColorStop(Math.max(0.02, at - 0.3), c.inks[2]);
      q.addColorStop(at, c.inks[0]);
      q.addColorStop(Math.min(0.98, at + 0.22), c.inks[1]);
      q.addColorStop(1, c.bg);
      g.fillStyle = q;
      g.fillRect(i * w, 0, w * 0.93, s);
    }
  }],
  // cubos empilhados que sobem e descem
  ['object', (g, s, c, t) => {
    const u = s * 0.13;
    const h = u * 0.58;
    for (let k = 0; k < 9; k++) {
      const x = k % 3;
      const y = (k / 3) | 0;
      const up = 0.5 + 3.3 * (0.5 + 0.5 * sin(x * 1.1 + y * 1.7 + t * 0.9 + c.seed * 9));
      const X = s / 2 + (x - y) * u;
      const Y = s * 0.6 + (x + y - 1) * h;
      const H = up * u * 0.8;
      g.fillStyle = c.inks[1];
      poly(g, X - u, Y, X, Y + h, X, Y + h - H, X - u, Y - H);
      g.fillStyle = third(c, c.inks[0], c.inks[1]);
      poly(g, X + u, Y, X, Y + h, X, Y + h - H, X + u, Y - H);
      g.fillStyle = c.inks[0];
      poly(g, X, Y - h - H, X + u, Y - H, X, Y + h - H, X - u, Y - H);
    }
  }],
  // estrela de retalho que gira
  ['grid-icons', (g, s, c, t) => {
    const h = s / 4;
    const turn = Math.floor(t * 0.7 + c.seed * 5);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const X = Math.min(x, 3 - x);
        const Y = Math.min(y, 3 - y);
        const k = X + Y + turn;
        g.fillStyle = c.inks[k % 3];
        g.save();
        g.translate((x + 0.5) * h, (y + 0.5) * h);
        g.scale(x > 1 ? -1 : 1, y > 1 ? -1 : 1);
        g.rotate(((turn + X * 2 + Y) % 4) * (Math.PI / 2));
        shape(g, X + Y === 2 ? 5 : 3, -h / 2, -h / 2, h);
        g.restore();
      }
  }],
  // escamas
  ['mosaic', (g, s, c, t) => {
    const n = 4;
    const w = s / n;
    for (let y = -1; y < 9; y++)
      for (let x = -1; x <= n; x++) {
        const X = (x + (y & 1 ? 1 : 0.5)) * w;
        const Y = y * w * 0.5;
        const k = Math.floor(x + y * 2 + t * 0.9 + 90);
        [0.5, 0.34, 0.17].forEach((r, i) => {
          g.fillStyle = i === 1 ? c.bg : c.inks[(k + (i ? 1 : 0)) % 3];
          disc(g, X, Y, w * r);
        });
      }
  }],
  // área empilhada que corre
  ['data', (g, s, c, t) => {
    const n = 22;
    const at = (k, u) => 0.13 + 0.16 * (0.5 + 0.5 * sin(u * 3.1 + k * 1.9 + t * 0.7 + c.seed * 9)) + 0.05 * sin(u * 8 + k - t);
    const base = new Array(n + 1).fill(0.06);
    for (let k = 0; k < 4; k++) {
      g.fillStyle = [c.inks[1], c.inks[0], third(c, c.inks[0], c.inks[1]), c.inks[1]][k];
      g.beginPath();
      const low = base.slice();
      for (let i = 0; i <= n; i++) {
        base[i] += at(k, i / n);
        g.lineTo((i / n) * s, s * (1 - base[i]));
      }
      for (let i = n; i >= 0; i--) g.lineTo((i / n) * s, s * (1 - low[i]));
      g.fill();
      for (let i = 0; i <= n; i++) base[i] += 0.018;
    }
  }],
  // letra de listras que correm
  ['type', (g, s, c, t) => {
    const ch = 'TKA8SMかB'[(hash(c.id, c.turn, 3) * 8) | 0];
    g.font = FONT(s * (ch === 'か' ? 0.78 : 0.98));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = 10;
    for (let i = 0; i < n; i++) {
      g.save();
      g.beginPath();
      g.rect(0, (i * s) / n, s, s / n + 0.5);
      g.clip();
      g.fillStyle = c.inks[i % 3];
      g.fillText(ch, s / 2 + sin(t * 1.3 + i * 0.55 + c.seed * 6) * s * 0.09, s * 0.55);
      g.restore();
    }
  }],
  // xadrez que incha
  ['illusion', (g, s, c, t) => {
    const n = 8;
    const b = 0.62 * sin(t * 0.7 + c.seed * 6);
    const p = (u, v) => {
      const x = u * 2 - 1;
      const y = v * 2 - 1;
      const k = 1 + b * Math.max(0, 1 - x * x - y * y) * 0.75;
      return [((x * k + 1) / 2) * s, ((y * k + 1) / 2) * s];
    };
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if ((x + y) % 2) continue;
        g.fillStyle = c.inks[Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)) < 1.6 ? 1 : 0];
        const [u, v, d] = [x / n, y / n, 1 / n];
        poly(g, ...p(u, v), ...p(u + d / 2, v), ...p(u + d, v), ...p(u + d, v + d / 2), ...p(u + d, v + d), ...p(u + d / 2, v + d), ...p(u, v + d), ...p(u, v + d / 2));
      }
  }],
  // anéis que pulsam com a batida
  ['sound', (g, s, c, t) => {
    const n = 20;
    const m = s / 2;
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r * 0.16 + t * 0.15 * (r % 2 ? -1 : 1);
        const v = 0.5 + 0.5 * sin(t * 3.2 - r * 0.9 + sin(i * 0.9 + c.seed * 9) * 2);
        const R = s * (0.15 + r * 0.095);
        g.fillStyle = c.inks[v > 0.7 ? 0 : r % 2 ? 1 : 2];
        disc(g, m + cos(a) * R, m + sin(a) * R, s * (0.01 + 0.0065 * r + v * 0.014));
      }
    g.fillStyle = c.inks[0];
    disc(g, m, m, s * (0.06 + 0.03 * sin(t * 3.2)));
  }],
  // tinta que se espalha no papel
  ['studio', (g, s, c, t) => {
    // cada gota abre rápido e vai parando; a borda é franja do papel, não respingo
    const k = (t * 0.24 + c.seed) % 1;
    const n = 150;
    const drops = [[0.34, 0.36, 0.33], [0.7, 0.66, 0.29], [0.76, 0.2, 0.15], [0.2, 0.82, 0.13]];
    const inks = [c.inks[0], c.inks[1], third(c, c.inks[0], c.inks[1])];
    for (let ring = 0; ring < 3; ring++)
      drops.forEach(([x, y, r], j) => {
        const e = 1 - (1 - Math.min(1, Math.max(0, k * 1.7 - j * 0.12))) ** 3;
        const R = r * s * e * [1.22, 0.98, 0.52][ring];
        g.fillStyle = [inks[2], inks[j % 2], inks[2]][ring];
        g.beginPath();
        for (let i = 0; i < n; i++) {
          const q = (i / n) * TAU;
          const soft = 0.09 * sin(q * 2 + j * 2 + ring) + 0.06 * sin(q * 5 + j + ring * 2) + 0.035 * sin(q * 11 + j * 3);
          const fringe = (hash(i, j, c.id + ring) - 0.5) * [0.13, 0.07, 0.1][ring];
          g.lineTo(x * s + cos(q) * R * (1 + soft + fringe), y * s + sin(q) * R * (1 + soft + fringe));
        }
        g.fill();
      });
  }],
  // ícones miúdos
  ['texture', (g, s, c, t) => {
    const n = 9;
    const h = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = wave(c, x / 3, y / 3, t);
        const X = (x + 0.5) * h;
        const Y = (y + 0.5) * h;
        const r = h * 0.4;
        g.fillStyle = c.inks[v > 0.62 ? 0 : v > 0.42 ? 1 : 2];
        const k = Math.floor(v * 7.99) % 4;
        if (k === 0) {
          // flor
          for (let i = 0; i < 4; i++) disc(g, X + cos((i * TAU) / 4) * r * 0.5, Y + sin((i * TAU) / 4) * r * 0.5, r * 0.5);
        } else if (k === 1) {
          // coração
          disc(g, X - r * 0.42, Y - r * 0.25, r * 0.46);
          disc(g, X + r * 0.42, Y - r * 0.25, r * 0.46);
          poly(g, X - r * 0.84, Y - r * 0.06, X + r * 0.84, Y - r * 0.06, X, Y + r * 0.9);
        } else if (k === 2) {
          // estrela
          const p = [];
          for (let i = 0; i < 8; i++) p.push(X + cos((i * TAU) / 8) * r * (i % 2 ? 0.34 : 1), Y + sin((i * TAU) / 8) * r * (i % 2 ? 0.34 : 1));
          poly(g, ...p);
        } else {
          g.fillRect(X - r, Y - r * 0.26, r * 2, r * 0.52);
          g.fillRect(X - r * 0.26, Y - r, r * 0.52, r * 2);
        }
      }
  }],
  // sol em dither
  ['gradient', (g, s, c, t) => {
    const n = 28;
    const h = s / n;
    const cy = 0.5 + 0.16 * sin(t * 0.5 + c.seed * 6);
    for (let k = 0; k < 2; k++) {
      g.fillStyle = c.inks[1 - k];
      g.beginPath();
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const d = Math.hypot(x / n - 0.5, y / n - cy);
          const v = k ? 1.15 - d * 2.9 : 0.95 - d * 1.5;
          if (v > BAYER[(x % 4) + (y % 4) * 4]) g.rect(x * h, y * h, h + 0.3, h + 0.3);
        }
      g.fill();
    }
  }],
  // esfera de pontos
  ['object', (g, s, c, t) => {
    const a = t * 0.6 + c.seed * 6;
    for (let i = 0; i < 150; i++) {
      const y = 1 - (i / 149) * 2;
      const r = Math.sqrt(1 - y * y);
      const q = i * 2.39996 + a;
      const z = sin(q) * r;
      if (z < -0.15) continue;
      g.fillStyle = c.inks[((i / 8) | 0) % 3];
      disc(g, s / 2 + cos(q) * r * s * 0.41, s / 2 + (y * 0.94 + z * 0.16) * s * 0.41, s * (0.008 + 0.022 * (z + 0.15)));
    }
  }],
  // arcos que viram
  ['grid-icons', (g, s, c, t) => {
    const h = s / 2;
    for (let i = 0; i < 4; i++) {
      const r = step(t * 0.45 + hash(i, c.id)) + ((hash(i, c.id, 2) * 4) | 0);
      g.save();
      g.beginPath();
      g.rect((i % 2) * h, (i >> 1) * h, h, h);
      g.clip();
      g.translate(((i % 2) + 0.5) * h, ((i >> 1) + 0.5) * h);
      g.rotate((r * Math.PI) / 2);
      [1, 0.76, 0.52, 0.28].forEach((k, j) => {
        g.fillStyle = j % 2 ? c.bg : c.inks[((j >> 1) + i) % 3];
        disc(g, -h / 2, -h / 2, h * k);
      });
      g.restore();
    }
  }],
  // cata-vento
  ['mosaic', (g, s, c, t) => {
    const n = 4;
    const h = s / n;
    for (let i = 0; i < n * n; i++) {
      const x = i % n;
      const y = (i / n) | 0;
      const q = step(t * 0.5 + (x + y) * 0.12 + c.seed);
      g.save();
      g.translate((x + 0.5) * h, (y + 0.5) * h);
      g.rotate((q * Math.PI) / 2);
      for (let k = 0; k < 4; k++) {
        g.rotate(Math.PI / 2);
        g.fillStyle = c.inks[(k + x + y) % 2 ? 0 : 1 + ((x + y) % 2)];
        poly(g, 0, 0, h / 2, 0, h / 2, h / 2);
      }
      g.restore();
    }
  }],
  // mapa de bolhas ligadas
  ['data', (g, s, c, t) => {
    const P = [];
    for (let i = 0; i < 9; i++) P.push([0.2 + 0.3 * (i % 3) + 0.2 * (hash(i, c.id) - 0.5) + 0.03 * sin(t + i), 0.22 + 0.29 * ((i / 3) | 0) + 0.2 * (hash(i, c.id, 4) - 0.5) + 0.03 * cos(t * 0.8 + i * 2), 0.018 + 0.085 * hash(i, c.id, 7) ** 1.6]);
    g.strokeStyle = c.inks[1];
    g.lineWidth = s * 0.008;
    P.forEach((p, i) =>
      P.slice(i + 1).forEach((q) => {
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.42) return;
        g.beginPath();
        g.moveTo(p[0] * s, p[1] * s);
        g.quadraticCurveTo(((p[0] + q[0]) / 2) * s, (Math.min(p[1], q[1]) - 0.06) * s, q[0] * s, q[1] * s);
        g.stroke();
      })
    );
    P.forEach((p, i) => {
      const r = p[2] * s * (1 + 0.16 * sin(t * 1.8 + i));
      g.fillStyle = c.inks[i % 3];
      disc(g, p[0] * s, p[1] * s, r);
      if (r > s * 0.04) {
        g.fillStyle = c.bg;
        disc(g, p[0] * s, p[1] * s, r * 0.55);
        g.fillStyle = c.inks[i % 3];
        disc(g, p[0] * s, p[1] * s, r * 0.28);
      }
    });
  }],
  // fita com falha: o sol fatiado
  ['studio', (g, s, c, t) => {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) / n) * 2 - 1;
      const w = Math.sqrt(Math.max(0, 0.64 - y * y)) * 0.5;
      if (!w) continue;
      const j = (hash(i, (t * 5) | 0, c.id) ** 4) * 0.34 * (sin(t * 1.1 + c.seed * 6) > 0 ? 1 : 0.25);
      const x = 0.5 + j - 0.02 + 0.02 * sin(t * 2 + i * 0.5);
      const H = s / n;
      g.fillStyle = c.inks[2];
      g.fillRect((x - w - 0.05) * s, i * H, w * 2 * s, H * 0.72);
      g.fillStyle = c.inks[1];
      g.fillRect((x - w + 0.05) * s, i * H, w * 2 * s, H * 0.72);
      g.fillStyle = c.inks[0];
      g.fillRect((x - w) * s, i * H, w * 2 * s, H * 0.72);
    }
  }],
];

// tudo que passa no mural, numa ordem em que abas iguais nunca ficam perto
const ALL = [...Object.entries(ART), ...MORE];
export const WALL = (() => {
  const left = ALL.slice();
  const out = [];
  while (left.length) {
    const near = out.slice(-5).map(([tab]) => tab);
    const many = (tab) => left.filter(([x]) => x === tab).length;
    const ok = left.filter(([tab]) => !near.includes(tab)).sort((a, b) => many(b[0]) - many(a[0]));
    const next = ok[0] || left[0];
    out.push(next);
    left.splice(left.indexOf(next), 1);
  }
  return out;
})();

/** Veste um quadrado do mural: arte, aba e cores, sem repetir nenhum vizinho. */
export function dress(c, turn, cells = []) {
  const far = (o) => Math.abs(o.col - c.col) + Math.abs(o.row - c.row);
  const on = cells.filter((o) => o !== c && o.art);
  const next = on.filter((o) => far(o) === 1);
  const from = c.col * 7 + c.row * 11 + turn * 5;
  const order = WALL.map((_, k) => WALL[(from + k) % WALL.length]);
  // do mais exigente pro mínimo: aba diferente à volta e arte única no mural;
  // arte repetida só longe; e, sempre, aba diferente da de quem encosta
  const pick =
    order.find(([tab, draw]) => !on.some((o) => o.draw === draw || (far(o) < 3 && o.art === tab))) ||
    order.find(([tab, draw]) => !on.some((o) => (far(o) < 5 && o.draw === draw) || (far(o) < 2 && o.art === tab))) ||
    order.find(([tab]) => !next.some((o) => o.art === tab));
  const pal = INKS.map((_, k) => INKS[(c.col + c.row * 2 + turn + k) % INKS.length]).find(([bg]) => !next.some((o) => o.bg === bg));
  [c.art, c.draw] = pick;
  // sem cor livre, fica com a que já tem: ela não repete nenhum vizinho
  if (pal || !c.bg) [c.bg, c.inks] = pal || INKS[0];
  c.turn = turn;
}
