// Mesh gradient: cada ponto, linha, arco, anel ou feixe carrega uma cor, e a
// imagem é a mistura deles. Só conta: roda na página e no worker.
export const KINDS = ['dot', 'line', 'arc', 'ring', 'beam'];
export const MAX_KNOTS = 24;
/** x, y de 0 a 1 na imagem; c = cor (-1 é o fundo); a = ângulo; l = comprimento; s = alcance */
export const knot = (over = {}) => ({ k: 'dot', x: 0.5, y: 0.5, c: 0, a: 0, l: 0.3, s: 1, ...over });
const clamp = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
/** O que vem de fora (link, arquivo) volta pro limite. */
export function cleanMesh(list) {
  return (Array.isArray(list) ? list : []).slice(0, MAX_KNOTS).filter((p) => p && typeof p === 'object').map((p) => ({
    k: KINDS.includes(p.k) ? p.k : 'dot', x: clamp(p.x, -0.5, 1.5, 0.5), y: clamp(p.y, -0.5, 1.5, 0.5),
    c: Math.round(clamp(p.c, -1, 15, 0)), a: Math.round(clamp(p.a, 0, 359, 0)), l: clamp(p.l, 0.01, 1.5, 0.3), s: clamp(p.s, 0.05, 6, 1),
  }));
}
// arranjos de partida; as cores entram na ordem do tema
const K = (k, x, y, c, a = 0, l = 0.3, s = 1) => ({ k, x, y, c, a, l, s });
export const LOOKS = {
  beams: [K('beam', 0.24, 0.16, 0, 62, 0.16, 1.5), K('beam', 0.24, 0.16, 1, 118, 0.1, 1.2), K('dot', 0.98, 0.1, 0), K('dot', 0.05, 0.86, 2), K('dot', 0.78, 0.9, -1, 0, 0.3, 1.7)],
  horizon: [K('line', 0.5, 0.02, 2, 0, 0.7), K('line', 0.5, 0.5, 0, 0, 0.7, 0.6), K('line', 0.5, 0.62, 1, 0, 0.7, 1.1), K('line', 0.5, 0.98, -1, 0, 0.7, 1.3)],
  sun: [K('ring', 0.5, 0.42, 1, 0, 0.14, 1), K('dot', 0.5, 0.42, 0, 0, 0.3, 0.7), K('ring', 0.5, 0.42, 2, 0, 0.46, 1.1), K('dot', 0.02, 0.98, -1, 0, 0.3, 1.5), K('dot', 0.98, 0.02, -1, 0, 0.3, 1.5)],
  silk: [K('arc', 0.1, 0.5, 0, 20, 0.5), K('arc', 0.32, 0.55, 1, 20, 0.5, 0.8), K('arc', 0.52, 0.55, -1, 20, 0.5), K('arc', 0.72, 0.6, 2, 20, 0.5, 0.9), K('arc', 0.94, 0.6, 0, 20, 0.5, 0.7)],
  cross: [K('line', 0.5, 0.46, 1, 0, 0.7, 0.55), K('line', 0.4, 0.5, 0, 90, 0.7, 0.55), K('dot', 0.1, 0.12, -1, 0, 0.3, 1.6), K('dot', 0.92, 0.14, 2, 0, 0.3, 1.1), K('dot', 0.1, 0.92, 2, 0, 0.3, 1.1), K('dot', 0.92, 0.92, -1, 0, 0.3, 1.6)],
  spots: [K('dot', 0.16, 0.2, 0), K('dot', 0.82, 0.14, 1), K('dot', 0.52, 0.52, -1), K('dot', 0.14, 0.86, 2), K('dot', 0.88, 0.82, 0), K('dot', 0.6, 0.94, 1, 0, 0.3, 0.7)],
};
export const LOOK_IDS = Object.keys(LOOKS);
export const lookOf = (id) => (LOOKS[id] || LOOKS.beams).map((p) => ({ ...p }));
/** Uma mistura nova, sem ponto em cima de ponto. */
export function rollMesh(rnd, colors) {
  if (rnd() < 0.35) return scatter(lookOf(LOOK_IDS[Math.floor(rnd() * LOOK_IDS.length)]), rnd, 0.12).map((p) => ({ ...p, c: p.c < 0 ? -1 : Math.floor(rnd() * colors) }));
  const n = 4 + Math.floor(rnd() * 4);
  const list = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    for (let t = 0; t < 8; t++) {
      const p = [rnd() * 1.1 - 0.05, rnd() * 1.1 - 0.05];
      const far = Math.min(9, ...list.map((q) => Math.hypot(q.x - p[0], q.y - p[1])));
      if (!best || far > best[2]) best = [...p, far];
    }
    const k = rnd() < 0.55 ? 'dot' : KINDS[1 + Math.floor(rnd() * 4)];
    list.push(knot({ k, x: best[0], y: best[1], c: i === 1 ? -1 : i % Math.max(1, colors), a: Math.floor(rnd() * 360), l: k === 'beam' ? 0.06 + rnd() * 0.2 : 0.12 + rnd() * 0.4, s: 0.6 + rnd() * 0.9 }));
  }
  return list;
}
export const scatter = (list, rnd, far = 0.5) => list.map((p) => ({ ...p, x: Math.min(1.05, Math.max(-0.05, p.x + (rnd() - 0.5) * 2 * far)), y: Math.min(1.05, Math.max(-0.05, p.y + (rnd() - 0.5) * 2 * far)), a: Math.round(p.a + (rnd() - 0.5) * 240 * far + 720) % 360 }));
/** Troca as cores entre os pontos, sem deixar tudo igual. */
export function shuffleColors(list, rnd) {
  const c = list.map((p) => p.c);
  for (let t = 0; t < 6; t++) {
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    if (list.some((p, i) => p.c !== c[i])) break;
  }
  return list.map((p, i) => ({ ...p, c: c[i] }));
}
const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2);
/**
 * Prepara a conta de um instante. Devolve at(x, y, out): x e y de 0 a 1;
 * out recebe [r, g, b] de 0 a 255 e, na 4ª casa, qual ponto ganha.
 */
export function meshAt({ mesh, colors, background, meshSoft = 0.45, turbulence = 0 }, ratio, time) {
  const [mx, my] = ratio >= 1 ? [ratio, 1] : [1, 1 / ratio];
  const list = mesh.length ? mesh : lookOf('beams');
  const n = list.length;
  const drift = 0.05 + turbulence * 0.05;
  const pow = 1.15 + (1 - meshSoft) ** 2 * 11;
  const half = pow / 2;
  const P = list.map((p, i) => {
    const f = 0.42 + ((i * 7) % 5) * 0.09;
    const a = ((p.a + Math.sin(time * f * 0.8 + i * 1.7) * drift * 90) * Math.PI) / 180;
    const hex = p.c < 0 || !colors.length ? background : colors[p.c % colors.length].color;
    return { t: KINDS.indexOf(p.k), ls: 2 * Math.log(p.s), wide: Math.max(0.03, p.l * 1.6), x: (p.x + Math.sin(time * f + i * 2.4) * drift) * mx, y: (p.y + Math.cos(time * f * 1.2 + i * 4.1) * drift) * my, cos: Math.cos(a), sin: Math.sin(a), l: p.l, r: rgb(hex)[0], g: rgb(hex)[1], b: rgb(hex)[2] };
  });
  return (u, v, out) => {
    const x = u * mx;
    const y = v * my;
    let r = 0;
    let g = 0;
    let b = 0;
    let sum = 0;
    let top = -1;
    let win = 0;
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const dx = x - p.x;
      const dy = y - p.y;
      // d2: distância ao quadrado (a potência já conta com isso)
      let d2;
      if (p.t === 0) d2 = dx * dx + dy * dy;
      else {
        // no eixo do ponto: q ao longo, w de lado
        const q = dx * p.cos + dy * p.sin;
        const w = dy * p.cos - dx * p.sin;
        if (p.t === 1) {
          const e = Math.max(0, Math.abs(q) - p.l);
          d2 = e * e + w * w;
        } else if (p.t === 2) {
          // meia volta que passa pelo ponto
          const c = w + p.l;
          const e = c >= 0 ? Math.sqrt(q * q + c * c) - p.l : 0;
          d2 = c >= 0 ? e * e : (Math.abs(q) - p.l) ** 2 + c * c;
        } else if (p.t === 3) d2 = (Math.sqrt(q * q + w * w) - p.l) ** 2;
        else {
          // feixe: perto do ponto é um foco; na direção dele a cor vai longe
          const off = Math.atan2(w, q) / p.wide;
          const m = 1.15 - Math.exp(-off * off);
          d2 = (q * q + w * w) * m * m;
        }
      }
      const weight = Math.exp(half * (p.ls - Math.log(d2 + 2e-5)));
      sum += weight;
      r += p.r * weight;
      g += p.g * weight;
      b += p.b * weight;
      if (weight > win) (win = weight), (top = i);
    }
    out[0] = Math.sqrt(r / sum) * 255;
    out[1] = Math.sqrt(g / sum) * 255;
    out[2] = Math.sqrt(b / sum) * 255;
    out[3] = top;
    return out;
  };
}
/**
 * Uma foto pequena vira pontos: junta pixels parecidos e vizinhos, e cada
 * grupo dá uma cor e um lugar.
 */
export function meshOf(px, w, h, n = 7) {
  const pts = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) pts.push([px[i], px[i + 1], px[i + 2], (x / w) * 190, (y / h) * 190]);
  const far = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);
  // começa pelos mais diferentes entre si
  const mid = [pts[Math.floor(pts.length / 2)]];
  const near = pts.map((p) => far(p, mid[0]));
  while (mid.length < n) {
    let at = 0;
    near.forEach((d, i) => d > near[at] && (at = i));
    mid.push(pts[at]);
    pts.forEach((p, i) => (near[i] = Math.min(near[i], far(p, pts[at]))));
  }
  let groups = mid.map((m) => [...m]);
  let size = [];
  for (let turn = 0; turn < 8; turn++) {
    const sum = groups.map(() => [0, 0, 0, 0, 0, 0]);
    for (const p of pts) {
      let best = 0;
      let d = Infinity;
      groups.forEach((g, i) => {
        const e = far(p, g);
        if (e < d) (d = e), (best = i);
      });
      p.forEach((v, i) => (sum[best][i] += v));
      sum[best][5] += 1;
    }
    size = sum.map((s) => s[5] / pts.length);
    groups = sum.map((s, i) => (s[5] ? s.slice(0, 5).map((v) => v / s[5]) : groups[i]));
  }
  const keep = groups.map((g, i) => [g, size[i]]).filter(([, s]) => s > 0.01).sort((a, b) => b[1] - a[1]);
  const hex = (g) => '#' + g.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  return {
    colors: keep.map(([g]) => ({ color: hex(g), weight: 1 })),
    mesh: keep.map(([g, s], i) => knot({ x: g[3] / 190, y: g[4] / 190, c: i, s: Math.min(1.8, 0.55 + Math.sqrt(s) * 1.6) })),
  };
}
