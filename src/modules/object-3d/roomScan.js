// Escanear o cômodo só com a câmera e o sensor de inclinação do celular.
// Os cantos do chão saem do ângulo: sabendo a altura do celular, a inclinação
// dá a distância. As fotos tiradas girando no lugar são coladas nas paredes,
// no chão e no teto. Só conta, sem tela: a câmera fica em roomCam.js.
// Mundo: y pra cima, a câmera em (0, 0, 0) e o chão em y = -altura.

export const LONG_FOV = 65; // graus no lado comprido do vídeo, a média dos celulares
const RAD = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** ângulos do sensor → os três eixos da câmera de trás no mundo. */
export function cameraAxes({ alpha = 0, beta = 0, gamma = 0 }, screenAngle = 0) {
  const [sa, ca, sb, cb, sg, cg] = [alpha, beta, gamma].flatMap((v) => [Math.sin(v * RAD), Math.cos(v * RAD)]);
  // eixos do aparelho em leste, norte, cima → x, cima, -norte
  const up3 = (x, y, z) => [x, z, -y];
  const dx = up3(ca * cg - sa * sb * sg, cg * sa + ca * sb * sg, -cb * sg);
  const dy = up3(-cb * sa, ca * cb, sb);
  const dz = up3(cg * sa * sb + ca * sg, sa * sg - ca * cg * sb, cb * cg);
  const [s, c] = [Math.sin(screenAngle * RAD), Math.cos(screenAngle * RAD)];
  return {
    right: dx.map((v, i) => c * v - s * dy[i]),
    up: dx.map((v, i) => s * v + c * dy[i]),
    fwd: dz.map((v) => -v),
  };
}

/** ponto do mundo → [x, y] na foto (0 a w, 0 a h), ou null se está atrás. */
export function project(p, cam, w, h) {
  const z = dot(p, cam.fwd);
  if (z < 1e-3) return null;
  const f = Math.max(w, h) / 2 / Math.tan((LONG_FOV / 2) * RAD);
  return [w / 2 + (dot(p, cam.right) / z) * f, h / 2 - (dot(p, cam.up) / z) * f];
}

/** onde a mira encosta no chão: [x, z] em metros, ou null se aponta pra cima. */
export function floorHit(fwd, tall, far = 15) {
  if (fwd[1] > -0.03) return null;
  const t = tall / -fwd[1];
  const p = [fwd[0] * t, fwd[2] * t];
  const d = Math.hypot(...p);
  return d > far ? null : p;
}

const inside = (P, [x, z]) => {
  let on = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [a, b] = [P[i], P[j]];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
  }
  return on;
};
/** os cantos em volta de quem escaneia, na ordem, seja qual for a ordem dos toques. */
export function floorPlan(corners) {
  const by = (c) => [...corners].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
  const here = by([0, 0]);
  if (inside(here, [0, 0])) return { plan: here, mid: [0, 0] };
  const mid = [0, 1].map((k) => corners.reduce((s, c) => s + c[k], 0) / corners.length);
  return { plan: by(mid), mid };
}

/** a que distância está a parede nessa direção. */
export function wallAt(plan, fwd) {
  const L = Math.hypot(fwd[0], fwd[2]);
  if (L < 1e-3) return null;
  const [dx, dz] = [fwd[0] / L, fwd[2] / L];
  let best = null;
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length];
    const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
    const det = dx * -ez + dz * ex;
    if (Math.abs(det) < 1e-9) return;
    const t = (a[0] * -ez + a[1] * ex) / det;
    const u = (dx * a[1] - dz * a[0]) / det;
    if (t > 0.05 && u >= -1e-6 && u <= 1 + 1e-6 && (best == null || t < best)) best = t;
  });
  return best;
}
/** altura do teto pela mira na quina de cima da parede. */
export function ceilingAt(plan, fwd, tall) {
  const r = wallAt(plan, fwd);
  if (r == null || fwd[1] <= 0) return null;
  const top = tall + (r * fwd[1]) / Math.hypot(fwd[0], fwd[2]);
  return top > tall + 0.2 && top < 12 ? top : null;
}

const TURNED = true;
/** paredes, chão e teto: origem, os dois lados e o tamanho de cada um. */
export function surfaces({ plan, mid }, tall, high) {
  const [y0, y1] = [-tall, high - tall];
  const xs = plan.map((p) => p[0]);
  const zs = plan.map((p) => p[1]);
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
  const [w, d] = [Math.max(...xs) - x0, Math.max(...zs) - z0];
  const flat = (y, turn) => {
    const pos = [];
    const uv = [];
    plan.forEach((a, i) => {
      const b = plan[(i + 1) % plan.length];
      for (const p of turn ? [mid, b, a] : [mid, a, b]) (pos.push(p[0], y, p[1]), uv.push((p[0] - x0) / w, (p[1] - z0) / d));
    });
    return { o: [x0, y, z0], a: [w, 0, 0], b: [0, 0, d], pos, uv };
  };
  const walls = plan.map((a, i) => {
    const b = plan[(i + 1) % plan.length];
    const [p, q, r, s] = [[a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]];
    // a face olha pra dentro
    const tri = [[p, 0, 0], [r, 1, 1], [q, 1, 0], [p, 0, 0], [s, 0, 1], [r, 1, 1]];
    return { o: p, a: [b[0] - a[0], 0, b[1] - a[1]], b: [0, y0 - y1, 0], pos: tri.flatMap((t) => t[0]), uv: tri.flatMap((t) => [t[1], t[2]]) };
  });
  return [flat(y0, TURNED), ...walls, flat(y1, !TURNED)];
}
const len = (v) => Math.hypot(...v);

/** pontos espalhados pelo cômodo: mostram o quanto já foi fotografado. */
export function lookPoints(list, step = 0.6) {
  return list.flatMap((s) => {
    const [n, m] = [Math.max(2, Math.round(len(s.a) / step)), Math.max(2, Math.round(len(s.b) / step))];
    return Array.from({ length: n * m }, (_, i) => {
      const [u, v] = [((i % n) + 0.5) / n, (Math.floor(i / n) + 0.5) / m];
      return s.o.map((o, k) => o + s.a[k] * u + s.b[k] * v);
    });
  });
}
export const sees = (cam, p, w, h, edge = 0.04) => {
  const q = project(p, cam, w, h);
  return !!q && q[0] > w * edge && q[0] < w * (1 - edge) && q[1] > h * edge && q[1] < h * (1 - edge);
};

/** a foto de uma superfície: cada pontinho pega a cor das fotos que mais olham pra ele. */
export function bake(s, shots, { density = 96, max = 720 } = {}) {
  const w = Math.max(8, Math.min(max, Math.round(len(s.a) * density)));
  const h = Math.max(8, Math.min(max, Math.round(len(s.b) * density)));
  const data = new Uint8ClampedArray(w * h * 4);
  const miss = [];
  const sum = [0, 0, 0];
  let seen = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [(x + 0.5) / w, (y + 0.5) / h];
      const p = [0, 1, 2].map((k) => s.o[k] + s.a[k] * u + s.b[k] * v);
      let [r, g, b, all] = [0, 0, 0, 0];
      for (const f of shots) {
        const q = project(p, f.cam, f.w, f.h);
        if (!q || q[0] < 0 || q[1] < 0 || q[0] >= f.w || q[1] >= f.h) continue;
        // o meio de cada foto manda; perto da borda ela some, e a emenda não aparece
        const edge = Math.min(q[0] / f.w, 1 - q[0] / f.w, q[1] / f.h, 1 - q[1] / f.h) * 2;
        const k = edge ** 5 + 1e-7;
        const at = ((q[1] | 0) * f.w + (q[0] | 0)) * 4;
        r += f.data[at] * k;
        g += f.data[at + 1] * k;
        b += f.data[at + 2] * k;
        all += k;
      }
      const i = (y * w + x) * 4;
      data[i + 3] = 255;
      if (!all) {
        miss.push(i);
        continue;
      }
      seen++;
      [r / all, g / all, b / all].forEach((c, k) => ((data[i + k] = c), (sum[k] += c)));
    }
  return { w, h, data, miss, mean: seen ? sum.map((c) => c / seen) : null, seen: seen / (w * h) };
}

/** tudo junto, no formato que o Scan 3D já desenha. */
export async function buildRoom({ corners, tall, high, shots, name, onStep = () => {} }) {
  const list = surfaces(floorPlan(corners), tall, high);
  const made = [];
  for (const [i, s] of list.entries()) {
    made.push(bake(s, shots));
    onStep((i + 1) / list.length);
    await new Promise((ok) => setTimeout(ok)); // a tela respira entre uma parede e outra
  }
  const known = made.filter((m) => m.mean);
  if (!known.length) return null;
  const all = [0, 1, 2].map((k) => known.reduce((t, m) => t + m.mean[k] * m.seen, 0) / known.reduce((t, m) => t + m.seen, 0));
  const parts = list.map((s, i) => {
    const { w, h, data, miss, mean } = made[i];
    for (const at of miss) (mean || all).forEach((c, k) => (data[at + k] = c)); // o que não foi visto fica na cor média
    return { pos: Float32Array.from(s.pos), index: null, uv: Float32Array.from(s.uv), col: null, nor: null, tint: [255, 255, 255], image: { w, h, data } };
  });
  return { parts, name, seen: made.reduce((t, m) => t + m.seen, 0) / made.length };
}
