// Figuras de pontos: rosa, borboletas, peixes, gente correndo. Cada uma sabe onde
// está cada ponto em qualquer hora da volta, e os movimentos fecham no fim.
import { createRng } from '../../core/seed.js';

const TAU = Math.PI * 2;
const { sin, cos, abs, sqrt, floor, round, min, max, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t;

function rose(n, r) {
  const P = 26;
  const d = new Float32Array(n * 6);
  const col = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / n;
    let kind = 0, a, b, c = 0;
    if (x < 0.8) {
      const k = floor((x / 0.8) * P);
      c = k;
      // a borda da pétala leva quase metade dos pontos: é ela que desenha a flor
      const e = r();
      if (e < 0.42) (a = r() * 2 - 1), (b = 1);
      else if (e < 0.62) (a = r() < 0.5 ? -1 : 1), (b = sqrt(r()));
      else (a = r() * 2 - 1), (b = sqrt(r()));
      col[i] = k % 5 === 4 ? 2 : k % 2;
    } else if (x < 0.87) (kind = 1), (a = r()), (b = r() * TAU), (col[i] = 3);
    else {
      kind = 2;
      c = x < 0.935 ? 0 : 1;
      const e = r();
      a = r();
      b = e < 0.45 ? (r() < 0.5 ? -1 : 1) : e < 0.6 ? 0 : r() * 2 - 1;
      col[i] = 3 + c;
    }
    d.set([kind, a, b, c, r(), r()], i * 6);
  }
  return {
    col,
    at(ph, i, o) {
      const [kind, a, b, c] = [d[i * 6], d[i * 6 + 1], d[i * 6 + 2], d[i * 6 + 3]];
      const sway = 0.05 * sin(ph * TAU);
      if (kind === 0) {
        const t = c / P;
        const th = c * 2.39996;
        // copo: sai do cabo pra fora e sobe; as de fora são mais baixas e viram a ponta
        const beat = 1 + 0.06 * sin(ph * TAU * 2 + t * 3);
        const v = b * (1 - 0.16 * a * a);
        const R = (0.08 + 0.6 * t) * beat;
        const H = 0.78 - 0.34 * t;
        const out = max(0, t - 0.35) * v ** 5;
        const q = R * sin((v * PI) / 2) ** 0.75 + 0.34 * out;
        const w = sin(PI * min(0.9, 0.2 + v * 0.5)) * (1.25 - 0.62 * t);
        const g = th + a * w;
        o[0] = q * cos(g) + sway;
        o[1] = 0.14 + H * (1 - cos((v * PI) / 2)) ** 0.9 - 0.16 * out;
        o[2] = q * sin(g);
      } else if (kind === 1) {
        o[0] = 0.1 * sin((1 - a) * 2.6) * (1 - a) + sway * (1 - a) + 0.018 * cos(b);
        o[1] = lerp(0.2, -1.02, a);
        o[2] = 0.018 * sin(b);
      } else {
        const s = c ? -1 : 1;
        const l = 0.5 * a;
        const w = 0.15 * sin(PI * a ** 0.8) * b;
        o[0] = 0.06 + s * l * 0.92 + sway * 0.4;
        o[1] = (c ? -0.62 : -0.38) + l * 0.5 - 0.35 * a * a * 0.5 + 0.03 * sin(ph * TAU + c * 2) * a;
        o[2] = w + s * l * 0.35;
      }
    },
  };
}

// a asa em volta do corpo: contorno, um contorno menor e as nervuras
function wing(r) {
  const up = r() < 0.6;
  const e = r();
  let s = r();
  let c = 1;
  if (e < 0.38) c = 1;
  else if (e < 0.55) c = 0.7;
  else if (e < 0.8) (s = (floor(s * 5) + 0.5) / 5), (c = sqrt(r()));
  else c = sqrt(r());
  const th = up ? lerp(-0.12, 1.42, s) : lerp(-1.35, -0.1, s);
  const R = (up ? 0.98 : 0.7) * sin(PI * lerp(0.06, 0.94, s)) ** 0.42 * (up ? 1 : 1 - 0.08 * cos(s * 9));
  return [cos(th) * R * c, sin(th) * R * c * 0.92 + 0.05, c === 1 ? 0 : c === 0.7 ? 2 : 1];
}
function flies(n, r, count) {
  const d = new Float32Array(n * 5);
  const col = new Uint8Array(n);
  const per = Array.from({ length: count }, (_, k) => ({ a: (k / count) * TAU + r() * 0.5, q: count > 1 ? 0.35 + r() * 0.6 : 0, y: count > 1 ? (r() * 2 - 1) * 0.8 : 0, s: count > 1 ? 0.27 + r() * 0.22 : 1, f: 5 + floor(r() * 4), g: r() * TAU, w: r() < 0.5 ? 1 : -1, c: k }));
  for (let i = 0; i < n; i++) {
    const k = min(count - 1, floor((i / n) * count));
    if (r() < 0.1) {
      const t = r();
      const ant = r() < 0.3;
      const sd = r() < 0.5 ? -1 : 1;
      d.set(ant ? [k, sd * 0.16 * t, 0.4 + 0.3 * sqrt(t), 0, 0] : [k, 0.045 * cos(t * 40), lerp(-0.5, 0.4, r()), 0.045 * sin(t * 40), 0], i * 5);
      col[i] = 3 + k;
    } else {
      const [x, y, c] = wing(r);
      const sd = r() < 0.5 ? -1 : 1;
      d.set([k, x * sd, y, 0, sd], i * 5);
      col[i] = c + k;
    }
  }
  return {
    col,
    at(ph, i, o) {
      const p = per[d[i * 5]];
      let [x, y, z, sd] = [d[i * 5 + 1], d[i * 5 + 2], d[i * 5 + 3], d[i * 5 + 4]];
      const f = 0.35 + 0.75 * sin(ph * TAU * (count > 1 ? p.f : 6) + p.g);
      if (sd) {
        const q = abs(x) + 0.03;
        x = sd * q * cos(f);
        z = q * sin(f);
      }
      // o corpo deitado pra frente, e a borboleta de frente pro caminho
      const tilt = count > 1 ? -0.7 : -0.35;
      const [y1, z1] = [y * cos(tilt) - z * sin(tilt), y * sin(tilt) + z * cos(tilt)];
      const T = ph * TAU * p.w + p.a;
      const yaw = count > 1 ? -T + (p.w > 0 ? PI : 0) : 0.5 * sin(ph * TAU);
      const [x2, z2] = [x * cos(yaw) + z1 * sin(yaw), -x * sin(yaw) + z1 * cos(yaw)];
      o[0] = x2 * p.s + p.q * cos(T) * 1.05;
      o[1] = y1 * p.s + p.y * 0.85 + (count > 1 ? 0.12 : 0.06) * sin(ph * TAU * 3 + p.g) - 0.05 * p.s * sin(ph * TAU * (count > 1 ? p.f : 6) + p.g);
      o[2] = z2 * p.s + p.q * sin(T);
    },
  };
}

function swim(n, r, count) {
  const d = new Float32Array(n * 4);
  const col = new Uint8Array(n);
  const per = Array.from({ length: count }, (_, k) => ({ a: (k / count) * TAU + r() * 0.25, q: 0.62 + r() * 0.36, y: (r() * 2 - 1) * 0.75, s: count > 1 ? 0.2 + r() * 0.13 : 1, g: r() * TAU, c: k }));
  const H = (x) => 0.36 * max(0, 1 - ((x - 0.12) / 0.7) ** 2) ** 0.62 * (x < 0.12 ? 1 : 0.94) + (x < -0.4 ? 0.05 : 0);
  for (let i = 0; i < n; i++) {
    const k = min(count - 1, floor((i / n) * count));
    const e = r();
    let x, y, z, c;
    if (e < 0.72) {
      // costelas de escama, e o contorno de cima e de baixo
      x = lerp(-0.62, 0.81, r());
      if (r() < 0.6) x = round(x * 11) / 11;
      const f = e < 0.2 ? (r() < 0.5 ? 0 : PI) + (r() - 0.5) * 0.12 : r() * TAU;
      y = H(x) * cos(f);
      z = H(x) * 0.42 * sin(f);
      c = x > 0.5 ? 1 : round(x * 11) % 2 ? 0 : 2;
    } else if (e < 0.9) {
      const t = r() < 0.4 ? 1 : sqrt(r());
      const s = r() * 2 - 1;
      x = -0.58 - 0.42 * t * (0.62 + 0.38 * abs(s));
      y = s * t * 0.36;
      z = 0;
      c = 1;
    } else {
      const t = r();
      const up = r() < 0.6;
      const h = sqrt(r());
      x = lerp(-0.25, 0.3, t);
      y = (up ? 1 : -1) * (H(x) + h * 0.17 * sin(PI * t ** 0.7));
      z = 0;
      c = 3;
    }
    d.set([k, x, y, z], i * 4);
    col[i] = c + k;
  }
  return {
    col,
    at(ph, i, o) {
      const p = per[d[i * 4]];
      const x = d[i * 4 + 1];
      const y = d[i * 4 + 2];
      const wag = (0.02 + 0.17 * max(0, (0.8 - x) / 1.8) ** 1.6) * sin(x * 3.4 + ph * TAU * (count > 1 ? 9 : 6) + p.g);
      const z = d[i * 4 + 3] + wag;
      if (count < 2) {
        o[0] = x + 0.04 * sin(ph * TAU * 2);
        o[1] = y + 0.06 * sin(ph * TAU);
        o[2] = z;
        return;
      }
      const T = -(ph * TAU + p.a);
      const [c, s] = [cos(T), sin(T)];
      // de lado pra volta: o nariz aponta pra frente
      o[0] = p.q * c + (x * s + z * c) * p.s;
      o[1] = p.y + y * p.s + 0.08 * sin(ph * TAU * 2 + p.g);
      o[2] = p.q * s + (-x * c + z * s) * p.s;
    },
  };
}

function runner(n, r) {
  // osso: [quanto pesa, qual peça, raio no começo, raio no fim, cor]
  const B = [[0.27, 'torso', 0.15, 0.2, 0], [0.12, 'head', 0.15, 0.15, 1], [0.1, 'th0', 0.1, 0.075, 2], [0.09, 'sh0', 0.075, 0.045, 3], [0.1, 'th1', 0.1, 0.075, 2], [0.09, 'sh1', 0.075, 0.045, 3], [0.03, 'ft0', 0.04, 0.035, 1], [0.03, 'ft1', 0.04, 0.035, 1], [0.05, 'ua0', 0.058, 0.048, 2], [0.045, 'fa0', 0.048, 0.034, 1], [0.05, 'ua1', 0.058, 0.048, 2], [0.045, 'fa1', 0.048, 0.034, 1]];
  const d = new Float32Array(n * 4);
  const col = new Uint8Array(n);
  const ends = [];
  let acc = 0;
  for (const b of B) ends.push((acc += b[0]));
  for (let i = 0; i < n; i++) {
    const x = (i / n) * acc;
    const k = min(B.length - 1, ends.findIndex((e) => x < e));
    const t = r() < 0.5 ? round(r() * 9) / 9 : r();
    d.set([k, t, r() * TAU, k === 1 ? r() * 2 - 1 : 1], i * 4);
    col[i] = B[k][4];
  }
  let last = -1;
  const J = {};
  const solve = (ph) => {
    if (ph === last) return;
    last = ph;
    const f = ph * TAU * 8;
    const bob = 0.05 * abs(sin(f)) - 0.02;
    const lean = 0.2;
    const hip = [-0.05, 0.02 + bob];
    const neck = [hip[0] + 0.52 * sin(lean), hip[1] + 0.52 * cos(lean)];
    J.torso = [hip, neck, 0];
    J.head = [[neck[0] + 0.06, neck[1] + 0.2], [neck[0] + 0.06, neck[1] + 0.2], 0];
    for (const s of [0, 1]) {
      const g = f + s * PI;
      const z = s ? 0.1 : -0.1;
      const h = 0.25 + 0.85 * sin(g);
      const kn = 0.25 + 0.85 * (1 + sin(g - 2.1)) * 0.75;
      const knee = [hip[0] + 0.45 * sin(h), hip[1] - 0.45 * cos(h)];
      const foot = [knee[0] + 0.45 * sin(h - kn), knee[1] - 0.45 * cos(h - kn)];
      const an = h - kn + 1.35;
      J['th' + s] = [hip, knee, z];
      J['sh' + s] = [knee, foot, z];
      J['ft' + s] = [foot, [foot[0] + 0.16 * sin(an), foot[1] - 0.16 * cos(an)], z];
      const sh = [neck[0] - 0.02, neck[1] - 0.04];
      const u = -0.15 - 0.85 * sin(g);
      const el = [sh[0] + 0.3 * sin(u), sh[1] - 0.3 * cos(u)];
      const w = u + 1.5;
      J['ua' + s] = [sh, el, z * 2.3];
      J['fa' + s] = [el, [el[0] + 0.28 * sin(w), el[1] - 0.28 * cos(w)], z * 2];
    }
  };
  return {
    col,
    at(ph, i, o) {
      solve(ph);
      const k = d[i * 4];
      const t = d[i * 4 + 1];
      const a = d[i * 4 + 2];
      const b = B[k];
      const [p, q, z] = J[b[1]];
      const R = lerp(b[2], b[3], t);
      if (k === 1) {
        const u = d[i * 4 + 3];
        const s = sqrt(1 - u * u);
        o[0] = p[0] + R * s * cos(a);
        o[1] = p[1] + R * u * 1.12;
        o[2] = R * s * sin(a);
        return;
      }
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [ux, uy] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      o[0] = lerp(p[0], q[0], t) - uy * R * cos(a) * (k ? 1 : 0.72);
      o[1] = lerp(p[1], q[1], t) + ux * R * cos(a) * (k ? 1 : 0.72);
      o[2] = z + R * sin(a) * (k ? 1 : 1.15);
    },
  };
}

function ladybug(n, r) {
  const d = new Float32Array(n * 5);
  const col = new Uint8Array(n);
  const spots = [[0.3, 0.32, 0.12], [0.42, -0.05, 0.13], [0.22, -0.4, 0.12]];
  for (let i = 0; i < n; i++) {
    const x = i / n;
    if (x < 0.74) {
      // meia casca de cada lado, que abre
      const s = x < 0.37 ? -1 : 1;
      const e = r();
      const a = r() * PI - PI / 2;
      const q = e < 0.3 ? 1 : sqrt(r());
      let [u, v] = [0.68 * q * cos(a), 0.78 * q * sin(a)];
      if (e > 0.82) (u = 0.012), (v = (r() * 2 - 1) * 0.76);
      const spot = spots.some(([a2, b2, R]) => Math.hypot(u - a2, v - b2) < R) || (Math.hypot(u, v - 0.5) < 0.13);
      d.set([0, u, v, 0.42 * sqrt(max(0, 1 - (u / 0.68) ** 2 - (v / 0.78) ** 2)), s], i * 5);
      col[i] = spot ? 1 : 0;
    } else if (x < 0.86) {
      const a = r() * TAU;
      const q = r() < 0.4 ? 1 : sqrt(r());
      d.set([1, 0.34 * q * cos(a), 0.8 + 0.2 * q * sin(a), 0.2 * sqrt(max(0, 1 - q * q)), 0], i * 5);
      col[i] = 1;
    } else if (x < 0.96) {
      const k = floor(r() * 6);
      const s = k % 2 ? 1 : -1;
      const t = r();
      d.set([2, s * (0.5 + 0.42 * t), [0.42, 0, -0.42][k >> 1] + [0.25, 0, -0.25][k >> 1] * t * t, -0.12 * t, k], i * 5);
      col[i] = 2;
    } else {
      const s = r() < 0.5 ? -1 : 1;
      const t = r();
      d.set([1, s * (0.1 + 0.16 * t), 0.96 + 0.2 * sqrt(t), 0.05, 0], i * 5);
      col[i] = 2;
    }
  }
  return {
    col,
    at(ph, i, o) {
      const kind = d[i * 5];
      let [x, y, z, s] = [d[i * 5 + 1], d[i * 5 + 2], d[i * 5 + 3], d[i * 5 + 4]];
      if (kind === 0) {
        const g = 0.5 - 0.5 * cos(ph * TAU * 2);
        const a = -0.62 * g * g;
        const [dx, dy] = [x, y - 0.62];
        x = s * (dx * cos(a) + -dy * sin(-a) * 1);
        y = 0.62 + dy * cos(a) + dx * sin(-a);
        z += 0.12 * g;
      } else if (kind === 2) y += 0.05 * sin(ph * TAU * 8 + s * 2.1);
      o[0] = x * 0.92;
      o[1] = y * 0.92 - 0.1;
      o[2] = z;
    },
  };
}

function globe(n, r) {
  const d = new Float32Array(n * 3);
  const col = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const e = r();
    if (e < 0.42) {
      const k = floor(r() * 9);
      d.set([0, ((k + 1) / 10 - 0.5) * PI, r() * TAU], i * 3);
      col[i] = k % 2;
    } else if (e < 0.8) {
      const k = floor(r() * 12);
      d.set([0, (r() - 0.5) * PI, (k / 12) * TAU], i * 3);
      col[i] = 2;
    } else {
      d.set([1, 1.28 + (r() < 0.5 ? 0 : 0.1) + r() * 0.015, r() * TAU], i * 3);
      col[i] = 3;
    }
  }
  return {
    col,
    at(ph, i, o) {
      const u = d[i * 3 + 1];
      const a = d[i * 3 + 2] + ph * TAU * (d[i * 3] ? -2 : 1);
      if (d[i * 3]) {
        const [x, z] = [u * cos(a) * 0.76, u * sin(a) * 0.76];
        o[0] = x;
        o[1] = x * 0.34;
        o[2] = z;
      } else {
        o[0] = 0.7 * cos(u) * cos(a);
        o[1] = 0.7 * sin(u);
        o[2] = 0.7 * cos(u) * sin(a);
      }
    },
  };
}

function knot(n, r) {
  const d = new Float32Array(n * 2);
  const col = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const t = r() < 0.65 ? round((i / n) * 150) / 150 : i / n;
    d.set([t, r() * TAU], i * 2);
    col[i] = floor((i / n) * 12);
  }
  const C = (t, o) => {
    const q = 0.6 + 0.26 * cos(3 * t);
    o[0] = q * cos(2 * t);
    o[1] = q * sin(2 * t);
    o[2] = 0.3 * sin(3 * t);
  };
  const [a, b] = [[0, 0, 0], [0, 0, 0]];
  return {
    col,
    at(ph, i, o) {
      const t = (d[i * 2] + ph) * TAU;
      C(t, a);
      C(t + 0.01, b);
      const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(dx, dy) || 1;
      const m = Math.hypot(dx, dy, dz);
      const g = d[i * 2 + 1];
      const [nx, ny] = [-dy / l, dx / l];
      o[0] = a[0] + 0.13 * (cos(g) * nx + (sin(g) * -dz * dx) / (l * m));
      o[1] = a[1] + 0.13 * (cos(g) * ny + (sin(g) * -dz * dy) / (l * m));
      o[2] = a[2] + 0.13 * sin(g) * (l / m);
    },
  };
}

// o scan que a pessoa abriu vira figura também
function scanned(n, r, cloud) {
  const src = cloud.pos;
  const all = src.length / 3;
  const lo = [9e9, 9e9, 9e9];
  const hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < all; i++) for (let k = 0; k < 3; k++) (lo[k] = min(lo[k], src[i * 3 + k])), (hi[k] = max(hi[k], src[i * 3 + k]));
  const s = 2 / max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-6);
  const col = new Uint8Array(n);
  const d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const at = floor(((i + r()) / n) * all) % all;
    for (let k = 0; k < 3; k++) d[i * 3 + k] = (src[at * 3 + k] - (lo[k] + hi[k]) / 2) * s * 0.9;
    col[i] = floor((d[i * 3 + 1] + 1) * 4);
  }
  return { col, at: (ph, i, o) => ((o[0] = d[i * 3]), (o[1] = d[i * 3 + 1]), (o[2] = d[i * 3 + 2])) };
}

const MAKE = {
  rose, butterflies: (n, r) => flies(n, r, 9), butterfly: (n, r) => flies(n, r, 1), fish: (n, r) => swim(n, r, 1), school: (n, r) => swim(n, r, 18),
  runner, ladybug, globe, knot,
};
export const FIGURES = [...Object.keys(MAKE), 'scan'];
export function figure(name, n, seed, cloud) {
  const r = createRng((seed * 19 + FIGURES.indexOf(name) * 101 + 3) | 0);
  return name === 'scan' && cloud ? scanned(n, r, cloud) : (MAKE[name] || rose)(n, r);
}
/** 'rose,fish' → só as que existem, sem repetir vazio */
export const figureList = (text, scan) => {
  const list = String(text || '').split(',').filter((k) => FIGURES.includes(k) && (k !== 'scan' || scan)).slice(0, 6);
  return list.length ? list : ['rose'];
};
