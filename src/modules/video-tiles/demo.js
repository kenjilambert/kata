// O vídeo de exemplo do Espelho: três carpas nadando, vistas de cima. Nenhum
// arquivo de vídeo: tudo é desenhado aqui, na resolução do grid.
// mais claras que as do Kata: o grid mede a luz antes de trocar pela paleta
const RED = '#ff6a4c';
const BLUE = '#58bff5';
const CREAM = '#f1eec0';
const INK = '#0a0a0a';
const DEEP = '#0c2c44';

// nadam em roda, uma atrás da outra: no mesmo passo, nunca se cobrem
const PACE = 0.42;
const FISH = [
  { size: 1.1, at: 0, r: 0.3, base: CREAM, spot: RED, spots: [[0.07, 0.35, 0.11], [0.32, -0.3, 0.17], [0.6, 0.35, 0.11]] },
  { size: 0.76, at: 1.8, r: 0.34, base: RED, spot: CREAM, spots: [[0.24, 0.25, 0.13], [0.54, -0.3, 0.1]] },
  { size: 0.64, at: 3.42, r: 0.31, base: CREAM, spot: INK, spots: [[0.18, -0.5, 0.1], [0.42, 0.45, 0.12], [0.66, -0.2, 0.08]] },
];

// a sozinha não anda em roda: nada no lugar, no eixo maior do quadro
const LONE = { size: 1.1, at: 0.4, lone: true, base: CREAM, spot: RED, spots: [[0.2, 0.1, 0.15], [0.52, -0.1, 0.15]] };

// largura do corpo da cabeça (0) ao rabo (1)
const girth = (s) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.09 + s * 0.87)), 0.8) * (1 - s * 0.42);

function drift(t, long, W, H) {
  const turn = (W > H ? Math.PI - 0.3 : -Math.PI / 2 + 0.3) + Math.sin(t * 0.55) * 0.2;
  const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
  const bow = Math.sin(t * 0.8 + 1) * 0.34;
  return Array.from({ length: 31 }, (_, i) => {
    const s = i / 30;
    const along = (0.58 - s) * long;
    const off = (bow * (s - 0.35) * (s - 0.35) + Math.sin(t * 0.7) * 0.03) * long;
    return [W / 2 + dx * along - dy * off, H / 2 + dy * along + dx * off];
  });
}

function spine(f, t, u, W, H) {
  const a = f.at + t * PACE + Math.sin(t * 0.5) * 0.1;
  const R = f.r * u;
  const wob = (k) => R * (1 + Math.sin(k * 2 + t * 0.13) * 0.14);
  const at = (k) => [
    W / 2 + Math.cos(k) * wob(k),
    H / 2 + Math.sin(k) * wob(k),
  ];
  const long = f.lone ? Math.min(Math.max(W, H) * 0.64, Math.min(W, H) * 1.05) : f.size * u * 0.62;
  // anda pra trás no caminho até somar o comprimento do corpo
  const raw = f.lone ? drift(t, long, W, H) : [at(a)];
  let k = a;
  const step = long / 30;
  while (raw.length < 31) {
    let dk = 0.02;
    const [x0, y0] = raw[raw.length - 1];
    for (let i = 0; i < 4; i++) {
      const [x, y] = at(k - dk);
      dk *= Math.min(3, step / (Math.hypot(x - x0, y - y0) || 1e-4));
    }
    k -= dk;
    raw.push(at(k));
  }
  return raw.map(([x, y], i) => {
    const s = i / 30;
    const [ax, ay] = raw[Math.max(0, i - 1)];
    const [bx, by] = raw[Math.min(30, i + 1)];
    const d = Math.hypot(ax - bx, ay - by) || 1;
    const nx = -(ay - by) / d;
    const ny = (ax - bx) / d;
    const beat = Math.sin(t * 4.2 * (1.3 - f.size * 0.3) - s * 4.6 + f.at) * long * 0.075 * (0.12 + s * s * 1.1);
    return { x: x + nx * beat, y: y + ny * beat, nx, ny, s, long };
  });
}

const body = (g, P, wide, grow = 0) => {
  const side = (q, sign) => [q.x + q.nx * sign * (girth(q.s) * wide + grow), q.y + q.ny * sign * (girth(q.s) * wide + grow)];
  g.beginPath();
  P.forEach((q, i) => (i ? g.lineTo(...side(q, 1)) : g.moveTo(...side(q, 1))));
  for (let i = P.length - 1; i >= 0; i--) g.lineTo(...side(P[i], -1));
  // focinho redondo
  const q = P[0];
  const out = wide * 0.62 + grow;
  const nose = (sign) => [q.x + q.ny * out + q.nx * sign * girth(0) * wide * 0.9, q.y - q.nx * out + q.ny * sign * girth(0) * wide * 0.9];
  g.bezierCurveTo(...nose(-1), ...nose(1), ...side(q, 1));
  g.closePath();
};

function fins(g, P, wide, t, f, color) {
  g.fillStyle = color;
  const fan = (q, sign, reach, back, open) => {
    const tx = -q.ny; // sentido do nado
    const ty = q.nx;
    const px = q.x + q.nx * sign * girth(q.s) * wide * 0.75;
    const py = q.y + q.ny * sign * girth(q.s) * wide * 0.75;
    const go = (out, along) => [px + q.nx * sign * out * reach - tx * along * reach, py + q.ny * sign * out * reach - ty * along * reach];
    g.beginPath();
    g.moveTo(px, py);
    g.quadraticCurveTo(...go(open, -0.12), ...go(open, back));
    g.quadraticCurveTo(...go(open * 0.55, back * 1.25), ...go(0.05, back * 0.75));
    g.closePath();
    g.fill();
  };
  const flap = 0.82 + Math.sin(t * 2.1 + f.at) * 0.16;
  for (const sign of [1, -1]) {
    fan(P[8], sign, wide * 2.1, 0.62, flap);
    fan(P[18], sign, wide * 1.2, 0.7, flap * 0.8);
  }
  // rabo em duas pontas, que atrasa em relação ao corpo
  const q = P[30];
  const p = P[26];
  const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const swing = Math.sin(t * 4.2 * (1.3 - f.size * 0.3) - 5.6 + f.at) * 0.5;
  const dx = (q.x - p.x) / d;
  const dy = (q.y - p.y) / d;
  const L = P[0].long * 0.3;
  const tip = (along, out) => [q.x + (dx * along - dy * (out + swing * along * 0.6)) * L, q.y + (dy * along + dx * (out + swing * along * 0.6)) * L];
  g.beginPath();
  g.moveTo(...tip(-0.35, 0.07));
  g.quadraticCurveTo(...tip(0.35, 0.2), ...tip(1, 0.55));
  g.quadraticCurveTo(...tip(0.72, 0.14), ...tip(0.5, 0));
  g.quadraticCurveTo(...tip(0.72, -0.14), ...tip(0.95, -0.5));
  g.quadraticCurveTo(...tip(0.35, -0.2), ...tip(-0.35, -0.07));
  g.closePath();
  g.fill();
}

function koi(g, f, t, u, W, H) {
  const P = spine(f, t, u, W, H);
  const wide = P[0].long * (f.lone ? 0.19 : 0.15);
  // sombra no fundo do tanque
  g.save();
  g.translate(u * 0.045, u * 0.06);
  g.fillStyle = INK;
  g.globalAlpha = 0.75;
  body(g, P, wide, u * 0.008);
  g.fill();
  fins(g, P, wide, t, f, INK);
  g.restore();
  g.globalAlpha = 0.85;
  fins(g, P, wide, t, f, f.base === RED ? RED : BLUE);
  g.globalAlpha = 1;
  body(g, P, wide);
  g.fillStyle = f.base;
  g.fill();
  g.save();
  body(g, P, wide);
  g.clip();
  g.fillStyle = f.spot;
  for (const [s, off, r] of f.spots) {
    const q = P[Math.round(s * 30)];
    g.beginPath();
    g.ellipse(q.x + q.nx * off * wide, q.y + q.ny * off * wide, r * P[0].long * 0.8, r * P[0].long * 0.52, Math.atan2(q.nx, -q.ny), 0, 7);
    g.fill();
  }
  // volume: um lado do corpo na sombra
  g.globalAlpha = 0.34;
  g.fillStyle = INK;
  g.translate(-wide * 0.5, -wide * 0.62);
  body(g, P, wide);
  g.rect(-W, -H, W * 3, H * 3);
  g.fill('evenodd');
  g.restore();
  // olhos
  g.fillStyle = INK;
  const e = P[3];
  for (const sign of [1, -1]) {
    g.beginPath();
    g.arc(e.x + e.nx * sign * girth(e.s) * wide * 0.72, e.y + e.ny * sign * girth(e.s) * wide * 0.72, wide * 0.17, 0, 7);
    g.fill();
  }
}

// `cols`/`rows` é o tamanho do quadro pequeno que o grid lê; `t` em segundos
export function drawKoi(g, cols, rows, t) {
  const u = Math.min(cols, rows) * 0.55 + Math.max(cols, rows) * 0.45;
  g.fillStyle = DEEP;
  g.fillRect(0, 0, cols, rows);
  const glow = g.createRadialGradient(cols * 0.3, rows * 0.2, 0, cols * 0.3, rows * 0.2, Math.hypot(cols, rows) * 0.9);
  glow.addColorStop(0, '#1d5f88');
  glow.addColorStop(0.55, DEEP);
  glow.addColorStop(1, INK);
  g.fillStyle = glow;
  g.fillRect(0, 0, cols, rows);
  // luz da água: anéis que abrem e somem
  g.lineWidth = Math.max(0.8, u * 0.012);
  g.strokeStyle = BLUE;
  for (let i = 0; i < 5; i++) {
    const life = (t * 0.16 + i / 5) % 1;
    const n = Math.floor(t * 0.16 + i / 5) * 7 + i * 3;
    const x = cols * (0.12 + ((n * 0.618) % 1) * 0.76);
    const y = rows * (0.12 + ((n * 0.382 + 0.2) % 1) * 0.76);
    for (const back of [0, 0.09]) {
      g.globalAlpha = Math.max(0, Math.sin(Math.PI * life)) * (back ? 0.35 : 0.6);
      g.beginPath();
      g.arc(x, y, Math.max(0.1, (life - back) * u * 0.34), 0, 7);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  // grid grosso: uma só, enchendo o quadro, pra ainda se ler peixe com poucos blocos
  const shoal = Math.min(cols, rows) < 44 ? [LONE] : FISH;
  for (const f of shoal.slice().reverse()) koi(g, f, t, u, cols, rows);
}
