// Apagar uma mancha: procura na própria foto um pedaço parecido com o que está
// em volta dela, copia por cima e acerta a luz pela beirada.

/**
 * px: RGBA, w x h. mask: 0 ou 1 por ponto (1 = apagar). Muda px no lugar.
 * Devolve o deslocamento usado, ou null se não achou de onde copiar.
 */
export function healArea(px, w, h, mask, rnd = Math.random) {
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
  if (x1 < 0) return null;
  const pad = 3;
  const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1];
  // a beirada: pontos fora da mancha, encostados nela
  const ring = [];
  for (let y = Math.max(0, y0 - pad); y <= Math.min(h - 1, y1 + pad); y++)
    for (let x = Math.max(0, x0 - pad); x <= Math.min(w - 1, x1 + pad); x++) {
      if (mask[y * w + x]) continue;
      let near = false;
      for (let j = -pad; j <= pad && !near; j++) for (let i = -pad; i <= pad && !near; i++) near = x + i >= 0 && x + i < w && y + j >= 0 && y + j < h && !!mask[(y + j) * w + x + i];
      if (near) ring.push([x, y]);
    }
  if (!ring.length) return null;
  const every = Math.max(1, Math.floor(ring.length / 220));
  const probe = ring.filter((_, i) => i % every === 0);
  const inside = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (mask[y * w + x]) inside.push([x, y]);
  const some = inside.filter((_, i) => i % Math.max(1, Math.floor(inside.length / 120)) === 0);
  const fits = (dx, dy) => x0 - pad + dx >= 0 && y0 - pad + dy >= 0 && x1 + pad + dx < w && y1 + pad + dy < h && !some.some(([x, y]) => mask[(y + dy) * w + x + dx]);
  const cost = (dx, dy, best) => {
    let s = 0;
    for (const [x, y] of probe) {
      const a = (y * w + x) * 4;
      const b = ((y + dy) * w + x + dx) * 4;
      s += (px[a] - px[b]) ** 2 + (px[a + 1] - px[b + 1]) ** 2 + (px[a + 2] - px[b + 2]) ** 2;
      if (s >= best) return s;
    }
    return s;
  };
  let best = Infinity;
  let at = null;
  const tryAt = (dx, dy) => {
    if (!fits(dx, dy)) return;
    // de perto é melhor: a luz e o grão combinam
    const far = 1 + Math.hypot(dx, dy) / (Math.max(w, h) * 2);
    const c = cost(dx, dy, best / far) * far;
    if (c < best) ((best = c), (at = [dx, dy]));
  };
  const reach = Math.max(bw, bh) * 4 + 40;
  for (let i = 0; i < 1400; i++) {
    const r = i < 900 ? reach : Math.max(w, h);
    tryAt(Math.round((rnd() * 2 - 1) * r), Math.round((rnd() * 2 - 1) * r));
  }
  for (let r = 8; r >= 1 && at; r >>= 1) for (let k = 0; k < 2; k++) for (const [i, j] of [[r, 0], [-r, 0], [0, r], [0, -r]]) tryAt(at[0] + i, at[1] + j);
  if (!at) return null;
  // a diferença na beirada escorre pra dentro da mancha
  const [gw, gh] = [bw + pad * 2, bh + pad * 2];
  const k = Math.max(1, Math.ceil(Math.max(gw, gh) / 90));
  const [cw, ch] = [Math.ceil(gw / k), Math.ceil(gh / k)];
  const d = new Float32Array(cw * ch * 3);
  const n = new Float32Array(cw * ch);
  const mean = [0, 0, 0];
  for (const [x, y] of ring) {
    const c = Math.floor((y - y0 + pad) / k) * cw + Math.floor((x - x0 + pad) / k);
    const a = (y * w + x) * 4;
    const b = ((y + at[1]) * w + x + at[0]) * 4;
    n[c]++;
    for (let q = 0; q < 3; q++) ((d[c * 3 + q] += px[a + q] - px[b + q]), (mean[q] += (px[a + q] - px[b + q]) / ring.length));
  }
  for (let c = 0; c < n.length; c++) for (let q = 0; q < 3; q++) d[c * 3 + q] = n[c] ? d[c * 3 + q] / n[c] : mean[q];
  for (let it = 0; it < 260; it++)
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const c = y * cw + x;
        if (n[c]) continue;
        const [l, r, u, b] = [x ? c - 1 : c, x < cw - 1 ? c + 1 : c, y ? c - cw : c, y < ch - 1 ? c + cw : c];
        for (let q = 0; q < 3; q++) d[c * 3 + q] = (d[l * 3 + q] + d[r * 3 + q] + d[u * 3 + q] + d[b * 3 + q]) / 4;
      }
  const from = px.slice();
  for (const [x, y] of inside) {
    const fx = Math.min(cw - 1, Math.max(0, (x - x0 + pad + 0.5) / k - 0.5));
    const fy = Math.min(ch - 1, Math.max(0, (y - y0 + pad + 0.5) / k - 0.5));
    const [i, j] = [Math.floor(fx), Math.floor(fy)];
    const [i1, j1] = [Math.min(cw - 1, i + 1), Math.min(ch - 1, j + 1)];
    const [u, v] = [fx - i, fy - j];
    const a = (y * w + x) * 4;
    const b = ((y + at[1]) * w + x + at[0]) * 4;
    for (let q = 0; q < 3; q++) {
      const g = (d[(j * cw + i) * 3 + q] * (1 - u) + d[(j * cw + i1) * 3 + q] * u) * (1 - v) + (d[(j1 * cw + i) * 3 + q] * (1 - u) + d[(j1 * cw + i1) * 3 + q] * u) * v;
      px[a + q] = Math.min(255, Math.max(0, from[b + q] + g));
    }
    px[a + 3] = from[b + 3];
  }
  return at;
}
