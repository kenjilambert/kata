// O gráfico em 3D: o papel deita, gira, e cada peça sobe do chão como um bloco.
// Vista isométrica (sem fuga), então sai em imagem, vídeo e SVG do mesmo jeito.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isSolid = (m) => m.k !== 'text' && m.k !== 'soft' && m.k !== 'line' && m.k !== 'plate' && !m.key && typeof m.c !== 'undefined' && !['grid', 'axis', 'soft', 'fg', 'bg'].includes(m.c);

/** Contorno da peça em pontos, no sentido do relógio. */
export function outlineOf(m, e = 1) {
  if (m.k === 'dot') return ring(m.x, m.y, m.r * e, 14);
  if (m.k === 'arc') {
    const off = m.raw ? 0 : -Math.PI / 2;
    const pad = Math.min(m.pad || 0, (m.a1 - m.a0) * 0.4);
    const a0 = m.a0 + pad / 2 + off;
    const a1 = a0 + (m.a1 - m.a0 - pad) * e;
    if (a1 - a0 > TAU - 1e-4) return ring(m.x, m.y, m.r1, 40);
    const n = clamp(Math.ceil((a1 - a0) / 0.16), 1, 40);
    const p = [];
    for (let i = 0; i <= n; i++) p.push([m.x + m.r1 * Math.cos(a0 + ((a1 - a0) * i) / n), m.y + m.r1 * Math.sin(a0 + ((a1 - a0) * i) / n)]);
    if (m.r0 > 0.5) for (let i = n; i >= 0; i--) p.push([m.x + m.r0 * Math.cos(a0 + ((a1 - a0) * i) / n), m.y + m.r0 * Math.sin(a0 + ((a1 - a0) * i) / n)]);
    else p.push([m.x, m.y]);
    return p;
  }
  if (m.k === 'poly' || m.k === 'loops') return m.k === 'loops' ? m.p[0] : m.p;
  const w = m.w ?? m.s * (m.part ?? 1);
  const h = m.h ?? m.s;
  if (w == null || h == null) return [];
  const [a, b] = [(w * (1 - e)) / 2, (h * (1 - e)) / 2];
  return [[m.x + a, m.y + b], [m.x + w - a, m.y + b], [m.x + w - a, m.y + h - b], [m.x + a, m.y + h - b]];
}
const ring = (x, y, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * TAU), y + r * Math.sin((i / n) * TAU)]);

/**
 * @param {object[]} marks
 * @param {object} o { tilt 0 a 90, turn graus, height 0 a 3, even (todas da mesma altura), sway 0 a 360, still (não reenquadra) }
 * @param {object} box área do gráfico
 */
export function spaceOf(marks, o, box, u, at = 0) {
  const turn = ((o.turn + (o.full ? 360 * at : (o.sway || 0) * Math.sin(TAU * at))) * Math.PI) / 180;
  const lean = Math.sin((clamp(90 - o.tilt, 6, 90) * Math.PI) / 180);
  const up = Math.cos((clamp(90 - o.tilt, 6, 90) * Math.PI) / 180) * o.height * 170 * u;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  // contraste separa os picos do resto; a curva decide quem sobe primeiro
  const highOf = (m) => clamp(0.5 + (clamp(m.z ?? 0.32, 0, 1) ** (o.curve || 1) - 0.5) * (o.contrast ?? 1), 0, 1);
  const flat = (x, y) => [c * x - s * y, (s * x + c * y) * lean];
  const lift = (m) => up * (m.k === 'text' ? (m.on !== undefined || m.plate ? 0.36 : 0) : m.k === 'line' ? (isLine(m) ? 0.36 : 0) : !isSolid(m) ? 0 : o.even ? 0.36 : 0.03 + 0.97 * highOf(m));
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  const eat = (x, y, h = 0) => ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y - h)), (y1 = Math.max(y1, y)));
  const inside = marks.filter((m) => !m.head);
  if (o.sway || o.full) {
    // girando, a moldura é fixa: cabe em qualquer ângulo
    const [w, h] = [box.w / 2, box.h / 2];
    const R = Math.hypot(w, h);
    const [cx, cy] = flat(box.x + w, box.y + h);
    (eat(cx - R, cy - R * lean, up), eat(cx + R, cy + R * lean));
  } else for (const m of inside) {
    const h = lift(m);
    if (m.k === 'line') m.p.forEach((p) => eat(...flat(...p), h));
    else if (m.k === 'soft') continue;
    else if (m.k === 'text') {
      // a palavra inteira precisa caber, não só o começo dela
      const w = m.t.length * m.s * 0.56;
      if (m.rot) for (const k of m.al === 'r' ? [-w, 0] : m.al === 'c' ? [-w / 2, w / 2] : [0, w]) eat(...flat(m.x + Math.cos(m.rot) * k, m.y + Math.sin(m.rot) * k), h);
      const a = m.rot ? 0 : m.al === 'r' ? -w : m.al === 'c' ? -w / 2 : 0;
      eat(...flat(m.x + a, m.y), h);
      if (!m.rot) eat(...flat(m.x + a + w, m.y + m.s * 0.5), h);
    }
    else outlineOf(m).forEach((p) => eat(...flat(...p), h));
  }
  const pad = 8 * u;
  const zoom = o.zoom ?? 1;
  const k = zoom * Math.min((box.w - pad * 2) / Math.max(1, x1 - x0), (box.h - pad * 2) / Math.max(1, y1 - y0), 1.6);
  const dx = box.x + box.w * (0.5 + (o.panX || 0)) - (k * (x0 + x1)) / 2;
  const dy = box.y + box.h * (0.5 + (o.panY || 0)) - (k * (y0 + y1)) / 2;
  const M = [k * c, k * s * lean, -k * s, k * c * lean, dx, dy];
  const go = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  const det = M[0] * M[3] - M[1] * M[2];
  const back = (x, y) => [(M[3] * (x - M[4]) - M[2] * (y - M[5])) / det, (-M[1] * (x - M[4]) + M[0] * (y - M[5])) / det];
  // o de trás primeiro
  const far = (m) => {
    if (m.k === 'text') return m.on !== undefined || m.plate ? 1e8 : -1e8;
    if (!isSolid(m) && !isLine(m)) return -1e9;
    if (m.k === 'line') return go(...m.p[Math.floor(m.p.length / 2)])[1];
    if (m.k === 'dot') return go(m.x, m.y)[1];
    if (m.k === 'arc') {
      const a = (m.a0 + m.a1) / 2 - (m.raw ? 0 : Math.PI / 2);
      const r = m.a1 - m.a0 > TAU - 0.01 ? 0 : (m.r0 + m.r1) / 2;
      return go(m.x + r * Math.cos(a), m.y + r * Math.sin(a))[1];
    }
    const p = outlineOf(m);
    return p.length ? go(p.reduce((t, q) => t + q[0], 0) / p.length, p.reduce((t, q) => t + q[1], 0) / p.length)[1] : 0;
  };
  const order = inside.map((m, i) => [m, far(m), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
  return { M, go, back, lift: (m) => lift(m) * k, order, solid: isSolid, high: highOf, glass: o.glass || 0, wall: o.wall || 'blend', fog: o.fog || 0, blur: (o.blur || 0) * u, focus: o.focus ?? 1, close: zoom > 1 };
}
const isLine = (m) => m.k === 'line' && !['grid', 'axis', 'soft', 'fg', 'bg'].includes(m.c);

/** Paredes que dão pra ver: cada lado virado pra frente vira um quadrilátero. */
export function wallsOf(points, go, h) {
  const p = points.map(([x, y]) => go(x, y));
  let area = 0;
  for (let i = 0; i < p.length; i++) {
    const [a, b] = [p[i], p[(i + 1) % p.length]];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const s = area >= 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const [a, b] = [p[i], p[(i + 1) % p.length]];
    const [dx, dy] = [(b[0] - a[0]) * s, (b[1] - a[1]) * s];
    // normal pra fora = (dy, -dx); de frente quando aponta pra baixo da tela
    if (-dx <= 1e-6) continue;
    const side = dy / (Math.hypot(dx, dy) || 1);
    out.push({ p: [a, b, [b[0], b[1] - h], [a[0], a[1] - h]], side });
  }
  return out;
}
