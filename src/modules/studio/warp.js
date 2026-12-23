// Deformar com a mão: empurrar, girar, inchar, murchar, a malha de pontos, o
// rastro do mouse e o caminho desenhado. Tudo vira um campo pequeno de
// "onde ler a foto": o ponto u mostra o que estava em u + campo(u).
//
// x e y vão de 0 a 1, y pra cima (como no shader). asp = largura / altura.

export const FIELD = 64;
export const newField = () => new Float32Array(FIELD * FIELD * 2);

function read(f, u, v, c) {
  const x = Math.min(FIELD - 1, Math.max(0, u * FIELD - 0.5));
  const y = Math.min(FIELD - 1, Math.max(0, v * FIELD - 0.5));
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j];
  const [i1, j1] = [Math.min(FIELD - 1, i + 1), Math.min(FIELD - 1, j + 1)];
  const at = (p, q) => f[(q * FIELD + p) * 2 + c];
  return (at(i, j) * (1 - a) + at(i1, j) * a) * (1 - b) + (at(i, j1) * (1 - a) + at(i1, j1) * a) * b;
}

export const HANDS = ['push', 'swirl', 'swirlL', 'bloat', 'pinch', 'calm'];
/** Quanto cada jeito mexe num ponto. k: força ali; [a, b]: do centro até o ponto, em alturas. */
function shove(kind, k, a, b, dx, dy, asp) {
  if (kind === 'push') return [-dx * k, -dy * k];
  if (kind === 'swirl' || kind === 'swirlL') {
    const t = k * (kind === 'swirl' ? 1 : -1);
    const [c, s] = [Math.cos(t), Math.sin(t)];
    return [(a * c - b * s - a) / asp, a * s + b * c - b];
  }
  const g = kind === 'bloat' ? -k : k;
  return [(a * g) / asp, b * g];
}
/** Uma passada do pincel. o: { x, y, dx, dy, r (em alturas), kind, amt }. stay: o que está congelado. */
export function liquify(f, o, asp, stay = null) {
  const old = f.slice();
  const amt = o.kind === 'push' ? 1 : o.amt ?? 0.08;
  for (let j = 0; j < FIELD; j++) {
    const v = (j + 0.5) / FIELD;
    if (Math.abs(v - o.y) >= o.r) continue;
    for (let i = 0; i < FIELD; i++) {
      const u = (i + 0.5) / FIELD;
      const [a, b] = [(u - o.x) * asp, v - o.y];
      const d = Math.hypot(a, b) / o.r;
      if (d >= 1) continue;
      const n = j * FIELD + i;
      const k = (1 - d * d) ** 2 * amt * (stay ? 1 - stay[n] : 1);
      if (o.kind === 'calm') {
        f[n * 2] = old[n * 2] * (1 - Math.min(1, k * 1.5));
        f[n * 2 + 1] = old[n * 2 + 1] * (1 - Math.min(1, k * 1.5));
        continue;
      }
      const [x, y] = shove(o.kind, k, a, b, o.dx || 0, o.dy || 0, asp);
      f[n * 2] = Math.max(-1, Math.min(1, read(old, u + x, v + y, 0) + x));
      f[n * 2 + 1] = Math.max(-1, Math.min(1, read(old, u + x, v + y, 1) + y));
    }
  }
}

// guardado em 16 bits; o jeito antigo (8 bits, até 0,35) continua abrindo
export function packField(f) {
  if (!f.some((v) => Math.abs(v) > 1e-4)) return '';
  const n = Int16Array.from(f, (v) => Math.round(v * 32767));
  const b = new Uint8Array(n.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096));
  return btoa(s);
}
export function openField(text, out = newField()) {
  out.fill(0);
  if (!text) return out;
  try {
    const s = atob(text);
    if (s.length === out.length) for (let i = 0; i < s.length; i++) out[i] = ((s.charCodeAt(i) - 128) / 127) * 0.35;
    else if (s.length === out.length * 2) {
      const b = Uint8Array.from(s, (c) => c.charCodeAt(0));
      new Int16Array(b.buffer).forEach((v, i) => (out[i] = v / 32767));
    }
  } catch {}
  return out;
}

// ---- malha: n x n pontos; d guarda o quanto cada um andou, em milésimos (y pra baixo) ----
export const newMesh = (n = 4) => ({ n, d: Array(n * n * 2).fill(0) });
export const meshMoved = (m) => !!m?.d?.some((v) => v);
const cr = (p, q, r, s, t) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
/** O quanto a malha anda no ponto (y pra baixo), em fração do quadro. */
export function meshAt(m, u, v) {
  const L = m.n - 1;
  const x = Math.min(1, Math.max(0, u)) * L;
  const y = Math.min(1, Math.max(0, v)) * L;
  const [i, j] = [Math.min(L - 1, Math.floor(x)), Math.min(L - 1, Math.floor(y))];
  const g = (p, q, c) => m.d[(Math.min(L, Math.max(0, q)) * m.n + Math.min(L, Math.max(0, p))) * 2 + c];
  return [0, 1].map((c) => {
    const row = (q) => cr(g(i - 1, q, c), g(i, q, c), g(i + 1, q, c), g(i + 2, q, c), x - i);
    return cr(row(j - 1), row(j), row(j + 1), row(j + 2), y - j) / 1000;
  });
}
/** Mais ou menos pontos sem perder o que já foi puxado. */
export function meshResize(m, n) {
  const out = newMesh(n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) meshAt(m, i / (n - 1), j / (n - 1)).forEach((v, c) => (out.d[(j * n + i) * 2 + c] = Math.round(v * 1000)));
  return out;
}
export function cleanMesh(m) {
  const n = Number.isInteger(m?.n) && m.n >= 3 && m.n <= 9 ? m.n : 4;
  if (!Array.isArray(m?.d) || m.d.length !== n * n * 2) return newMesh(n);
  return { n, d: m.d.map((v) => (Number.isFinite(v) ? Math.round(Math.min(1500, Math.max(-1500, v))) : 0)) };
}
function addMesh(f, m) {
  for (let j = 0; j < FIELD; j++)
    for (let i = 0; i < FIELD; i++) {
      const u = (i + 0.5) / FIELD;
      const v = 1 - (j + 0.5) / FIELD;
      // de onde veio o que está aqui: procura o ponto que, andando, cai aqui
      let [a, b] = [u, v];
      for (let k = 0; k < 6; k++) {
        const [x, y] = meshAt(m, a, b);
        a = (a + u - x) / 2;
        b = (b + v - y) / 2;
      }
      const o = (j * FIELD + i) * 2;
      f[o] += a - u;
      f[o + 1] -= b - v;
    }
}

// ---- rastro: pontos por onde o mouse passou, cada um sumindo com a idade ----
export const newTrail = () => ({ amt: 100, size: 26, fade: 45, kind: 'push', rec: [] });
/** Pontos vivos agora. rec: [posição 0 a 1000, x, y em milésimos, ...]; pos: 0 a 1 na volta. */
export function recordedTrail(rec, pos, fade) {
  const out = [];
  for (let i = 0; i + 5 < rec.length; i += 3) {
    const t = rec[i + 3] / 1000;
    let age = pos - t;
    if (age < 0) age += 1;
    if (age >= fade || rec[i + 3] < rec[i]) continue;
    const [dx, dy] = [(rec[i + 4] - rec[i + 1]) / 1000, (rec[i + 5] - rec[i + 2]) / 1000];
    out.push({ x: rec[i + 4] / 1000, y: 1 - rec[i + 5] / 1000, dx, dy: -dy, life: 1 - age / fade });
  }
  return out;
}
export function cleanTrail(t) {
  const d = newTrail();
  const n = (v, a, b, def) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : def);
  const rec = (Array.isArray(t?.rec) ? t.rec : []).slice(0, 1800).map((v) => Math.round(n(v, -2000, 3000, 0)));
  return { amt: n(t?.amt, -400, 400, d.amt), size: n(t?.size, 4, 80, d.size), fade: n(t?.fade, 5, 100, d.fade), kind: HANDS.slice(0, 5).includes(t?.kind) ? t.kind : 'push', rec: rec.slice(0, rec.length - (rec.length % 3)) };
}
function addTrail(f, pts, o, asp) {
  const r = o.size / 100;
  const list = pts.slice(-70);
  for (let j = 0; j < FIELD; j++)
    for (let i = 0; i < FIELD; i++) {
      const u = (i + 0.5) / FIELD;
      const v = (j + 0.5) / FIELD;
      let [x, y] = [0, 0];
      for (const p of list) {
        const [a, b] = [(u - p.x) * asp, v - p.y];
        const d = (a * a + b * b) / (r * r);
        if (d >= 1) continue;
        const speed = Math.min(0.2, Math.hypot(p.dx * asp, p.dy));
        const k = (1 - d) ** 2 * p.life * p.life * (o.amt / 100);
        const s = shove(o.kind, o.kind === 'push' ? k * 1.4 : Math.max(-0.9, Math.min(0.9, k * speed * 5)), a, b, p.dx, p.dy, asp);
        x += s[0];
        y += s[1];
      }
      const n = (j * FIELD + i) * 2;
      f[n] += Math.max(-0.6, Math.min(0.6, x));
      f[n + 1] += Math.max(-0.6, Math.min(0.6, y));
    }
}
/** Tudo somado. O que está congelado não anda. */
export function wholeField(push, mesh, trail, pts, stay, asp) {
  const f = push.slice();
  if (meshMoved(mesh)) addMesh(f, mesh);
  if (pts?.length) addTrail(f, pts, trail, asp);
  if (stay) for (let i = 0; i < stay.length; i++) if (stay[i]) ((f[i * 2] *= 1 - stay[i]), (f[i * 2 + 1] *= 1 - stay[i]));
  return f;
}
/** A máscara de congelar (lado side, 0 a 255) no tamanho do campo, com beirada macia. */
export function stayMap(map, side) {
  if (!map.some((v) => v > 127)) return null;
  const k = side / FIELD;
  const out = new Float32Array(FIELD * FIELD);
  for (let j = 0; j < FIELD; j++)
    for (let i = 0; i < FIELD; i++) {
      let s = 0;
      for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) s += map[(j * k + y) * side + i * k + x];
      out[j * FIELD + i] = s / (k * k * 255);
    }
  return out;
}

// ---- caminho desenhado: pontos em milésimos, y pra baixo ----
export const PATH_POINTS = 32;
export const PATH_DEFAULT = [80, 700, 250, 360, 420, 300, 560, 520, 700, 720, 920, 300];
/** Menos pontos, do mesmo desenho: n pontos com a mesma distância entre eles. */
export function evenPoints(pts, asp, n = PATH_POINTS) {
  if (pts.length < 2) return pts;
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot((pts[i][0] - pts[i - 1][0]) * asp, pts[i][1] - pts[i - 1][1]));
  const L = at.at(-1);
  if (!L) return pts.slice(0, 1);
  const out = [];
  let k = 1;
  for (let i = 0; i < n; i++) {
    const s = (L * i) / (n - 1);
    while (k < at.length - 1 && at[k] < s) k++;
    const t = (s - at[k - 1]) / Math.max(1e-9, at[k] - at[k - 1]);
    out.push([0, 1].map((c) => pts[k - 1][c] + (pts[k][c] - pts[k - 1][c]) * t));
  }
  return out;
}
/** Curva macia que passa pelos pontos. flat: [x, y, x, y...]; devolve [[x, y]...] na mesma medida. */
export function smoothPath(flat, step = 8) {
  const p = [];
  for (let i = 0; i + 1 < flat.length; i += 2) p.push([flat[i], flat[i + 1]]);
  if (p.length < 3) return p;
  const out = [];
  const g = (i) => p[Math.min(p.length - 1, Math.max(0, i))];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < step; k++) out.push([0, 1].map((c) => cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], k / step)));
  out.push(p.at(-1));
  return out;
}
export const cleanPath = (p) => (Array.isArray(p) && p.length >= 4 && p.every(Number.isFinite) ? p.slice(0, PATH_POINTS * 2).map((v) => Math.round(Math.min(3000, Math.max(-2000, v)))).slice(0, p.length & ~1) : null);
/** Pra cada ponto do quadro: quanto do caminho já passou, distância com lado, e a direção (y pra cima). */
export function pathTexture(flat, asp, side = 160) {
  const line = smoothPath(flat, 4).map(([x, y]) => [(x / 1000) * asp, 1 - y / 1000]);
  const seg = [];
  let L = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (n < 1e-6) continue;
    seg.push([a[0], a[1], (b[0] - a[0]) / n, (b[1] - a[1]) / n, n, L]);
    L += n;
  }
  const out = new Float32Array(side * side * 4);
  if (!seg.length) return { data: out, side, length: 0 };
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const x = ((i + 0.5) / side) * asp;
      const y = (j + 0.5) / side;
      let best = 1e9;
      let sign = 1;
      let [wt, ws, wx, wy] = [0, 0, 0, 0];
      seg.forEach(([ax, ay, tx, ty, n, s0], k) => {
        const run = (x - ax) * tx + (y - ay) * ty;
        // antes do começo e depois do fim a conta segue reto
        const t = Math.min(n, Math.max(0, run));
        const d = (x - ax - tx * t) ** 2 + (y - ay - ty * t) ** 2;
        if (d < best) ((best = d), (sign = tx * (y - ay) - ty * (x - ax) >= 0 ? 1 : -1));
        // direção e posição são a média do que está perto: sem degrau na curva
        const w = n / (d + 0.0006) ** 2.5;
        wt += w;
        ws += w * (s0 + (k === 0 && run < 0 ? run : k === seg.length - 1 && run > n ? run : t));
        wx += w * tx;
        wy += w * ty;
      });
      const m = Math.hypot(wx, wy) || 1;
      const o = (j * side + i) * 4;
      out[o] = ws / wt / L;
      out[o + 1] = Math.sqrt(best) * sign;
      // o tamanho da direção diz o quanto ela é certa (perto de duas voltas, ela some)
      out[o + 2] = (wx / m) * Math.min(1, (m / wt) * 1.6);
      out[o + 3] = (wy / m) * Math.min(1, (m / wt) * 1.6);
    }
  return { data: out, side, length: L };
}
