// Junta as peças de um SVG de verdade. Duas formas só encostadas deixam uma
// linha fina entre elas em qualquer programa: cada borda é suavizada sozinha e
// o fundo vaza no meio. Aqui o desenho inteiro vira um mapa de contornos:
//   • mesma cor e encostada: um contorno só;
//   • cores vizinhas: a de baixo passa um fio por baixo da de cima;
//   • forma toda dentro de outra: a de baixo sai sem furo.
// Curva continua curva (Bézier). O que não é cor chapada (texto, foto, linha,
// transparência) passa como veio, na mesma ordem.
import { parseSvg, writeSvg, collect } from './weldRead.js';

const at = (e, t) => {
  if (e.length === 4) return [e[0] + (e[2] - e[0]) * t, e[1] + (e[3] - e[1]) * t];
  const u = 1 - t;
  const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [a * e[0] + b * e[2] + c * e[4] + d * e[6], a * e[1] + b * e[3] + c * e[5] + d * e[7]];
};
const slope = (e, t) => {
  if (e.length === 4) return [e[2] - e[0], e[3] - e[1]];
  const u = 1 - t;
  const [a, b, c] = [3 * u * u, 6 * u * t, 3 * t * t];
  const v = [a * (e[2] - e[0]) + b * (e[4] - e[2]) + c * (e[6] - e[4]), a * (e[3] - e[1]) + b * (e[5] - e[3]) + c * (e[7] - e[5])];
  // ponta sem alça: olha um tico pra dentro
  if (Math.hypot(v[0], v[1]) > 1e-9) return v;
  const q = at(e, t < 0.5 ? t + 0.01 : t - 0.01);
  const p = at(e, t);
  return t < 0.5 ? [q[0] - p[0], q[1] - p[1]] : [p[0] - q[0], p[1] - q[1]];
};
const half = (e) => {
  const m = (a, b) => (a + b) / 2;
  const [x0, y0, x1, y1, x2, y2, x3, y3] = e;
  const [ax, ay, bx, by, cx, cy] = [m(x0, x1), m(y0, y1), m(x1, x2), m(y1, y2), m(x2, x3), m(y2, y3)];
  const [dx, dy, ex, ey] = [m(ax, bx), m(ay, by), m(bx, cx), m(by, cy)];
  const [fx, fy] = [m(dx, ex), m(dy, ey)];
  return [[x0, y0, ax, ay, dx, dy, fx, fy], [fx, fy, ex, ey, cx, cy, x3, y3]];
};
// o trecho t0..t1 de uma curva
const cut = (e, t0, t1) => {
  if (t0 <= 0 && t1 >= 1) return e.slice();
  const p = at(e, t0);
  const q = at(e, t1);
  if (e.length === 4) return [...p, ...q];
  const k = (t1 - t0) / 3;
  const u = (t) => {
    const w = 1 - t;
    return [3 * w * w * (e[2] - e[0]) + 6 * w * t * (e[4] - e[2]) + 3 * t * t * (e[6] - e[4]), 3 * w * w * (e[3] - e[1]) + 6 * w * t * (e[5] - e[3]) + 3 * t * t * (e[7] - e[5])];
  };
  const [a, b] = [u(t0), u(t1)];
  return [...p, p[0] + a[0] * k, p[1] + a[1] * k, q[0] - b[0] * k, q[1] - b[1] * k, ...q];
};
const flipE = (e) => (e.length === 4 ? [e[2], e[3], e[0], e[1]] : [e[6], e[7], e[4], e[5], e[2], e[3], e[0], e[1]]);

// quantas voltas a borda dá em torno do ponto (curva resolvida de verdade)
function crossCubic(e, x, y, depth) {
  const [y0, y1, y2, y3] = [e[1], e[3], e[5], e[7]];
  if ((y0 > y && y1 > y && y2 > y && y3 > y) || (y0 <= y && y1 <= y && y2 <= y && y3 <= y)) return 0;
  if (e[0] <= x && e[2] <= x && e[4] <= x && e[6] <= x) return 0;
  if (depth === 0 || (e[0] > x && e[2] > x && e[4] > x && e[6] > x)) {
    const s = y0 <= y;
    if (s === y3 <= y) return 0;
    if (depth === 0 && (e[0] + e[6]) / 2 <= x) return 0;
    return s ? 1 : -1;
  }
  const [a, b] = half(e);
  return crossCubic(a, x, y, depth - 1) + crossCubic(b, x, y, depth - 1);
}
function winds(list, x, y) {
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.length === 4) {
      const s = e[1] <= y;
      if (s === e[3] <= y) continue;
      if (e[0] + ((y - e[1]) * (e[2] - e[0])) / (e[3] - e[1]) > x) w += s ? 1 : -1;
    } else w += crossCubic(e, x, y, 22);
  }
  return w;
}
const inPart = (p, x, y) => {
  const b = p.box;
  if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) return false;
  const w = winds(p.es, x, y);
  return p.even ? (w & 1) !== 0 : w !== 0;
};
const inItem = (it, x, y) => {
  if (!inPart(it, x, y)) return false;
  for (const c of it.clips) if (!inPart(c, x, y)) return false;
  return true;
};

/**
 * @param {Array<{es:number[][], even:boolean, box:number[], clips:any[], paint:number}>} items de baixo pra cima
 * @param {{box:number[], tol:number, lip:number}} o
 * @returns {{bg:number, layers:Array<{paint:number, parts:number[][][][]}>}|null} null: não fechou, use o original
 */
export function weldItems(items, { box, tol: T, lip }) {
  const [X0, Y0, X1, Y1] = box;
  // o fundo é um retângulo inteiro lá embaixo: nada precisa abrir furo nele
  const first = items[0];
  const bg = first && !first.clips.length && first.es.length === 4 && first.es.every((e) => e.length === 4 && (Math.abs(e[0] - e[2]) < T || Math.abs(e[1] - e[3]) < T)) && first.box[0] <= X0 + T && first.box[1] <= Y0 + T && first.box[2] >= X1 - T && first.box[3] >= Y1 - T ? first.paint : -1;
  if (bg >= 0 && items.length === 1) return { bg, layers: [] };

  // 1. todas as bordas
  const E = [];
  const seen = new Set();
  for (const it of items) {
    if (it === first && bg >= 0) continue;
    for (const e of it.es) E.push(e);
    for (const c of it.clips) if (!seen.has(c)) seen.add(c), E.push(...c.es);
  }
  if (!E.length) return { bg, layers: [] };

  // 2. grade de busca
  let [gx0, gy0, gx1, gy1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const e of E) for (let i = 0; i < e.length; i += 2) (gx0 = Math.min(gx0, e[i])), (gx1 = Math.max(gx1, e[i])), (gy0 = Math.min(gy0, e[i + 1])), (gy1 = Math.max(gy1, e[i + 1]));
  const pad = 4 * T;
  gx0 -= pad;
  gy0 -= pad;
  const [gw, gh] = [gx1 - gx0 + pad, gy1 - gy0 + pad];
  const g = Math.max(8 * T, Math.sqrt((gw * gh) / Math.min(400000, Math.max(16, E.length))));
  const cols = Math.max(1, Math.ceil(gw / g));
  const rows = Math.max(1, Math.ceil(gh / g));
  const col = (x) => Math.max(0, Math.min(cols - 1, Math.floor((x - gx0) / g)));
  const row = (y) => Math.max(0, Math.min(rows - 1, Math.floor((y - gy0) / g)));

  // cada borda em trechinhos retos: [borda, t0, t1, x0, y0, x1, y1]
  const segs = [];
  E.forEach((e, k) => {
    if (e.length === 4) return segs.push([k, 0, 1, e[0], e[1], e[2], e[3]]);
    const n = 12;
    let p = [e[0], e[1]];
    for (let i = 1; i <= n; i++) {
      const q = i === n ? [e[6], e[7]] : at(e, i / n);
      segs.push([k, (i - 1) / n, i / n, p[0], p[1], q[0], q[1]]);
      p = q;
    }
  });
  const cells = new Array(cols * rows);
  segs.forEach((s, i) => {
    // a corda de uma curva passa um pouco pra dentro dela
    const sag = E[s[0]].length === 4 ? 2 * T : 2 * T + Math.hypot(s[5] - s[3], s[6] - s[4]) * 0.08;
    const [ax, bx] = s[3] < s[5] ? [s[3], s[5]] : [s[5], s[3]];
    const [ay, by] = s[4] < s[6] ? [s[4], s[6]] : [s[6], s[4]];
    const [c0, c1, r0, r1] = [col(ax - sag), col(bx + sag), row(ay - sag), row(by + sag)];
    const slim = c1 > c0 && r1 > r0;
    const [dx, dy] = [s[5] - s[3], s[6] - s[4]];
    const len = Math.hypot(dx, dy) || 1;
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        // linha torta comprida não entra nas casas longe dela
        if (slim) {
          const mx = gx0 + (c + 0.5) * g - s[3];
          const my = gy0 + (r + 0.5) * g - s[4];
          if (Math.abs(mx * dy - my * dx) / len > g * 0.7072 + sag) continue;
        }
        (cells[r * cols + c] ||= []).push(i);
      }
  });

  // 3. vértices: pontos a menos de T são o mesmo
  const VX = [];
  const VY = [];
  const near = new Map();
  const key = (i, j) => i * 67108864 + j;
  const vert = (x, y) => {
    const i = Math.floor((x - gx0) / T);
    const j = Math.floor((y - gy0) / T);
    let best = -1;
    let bd = T * T;
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) {
        const list = near.get(key(a, b));
        if (list) for (const v of list) {
          const d = (VX[v] - x) ** 2 + (VY[v] - y) ** 2;
          if (d < bd) (bd = d), (best = v);
        }
      }
    if (best >= 0) return best;
    const v = VX.push(x) - 1;
    VY.push(y);
    const k = key(i, j);
    near.has(k) ? near.get(k).push(v) : near.set(k, [v]);
    return v;
  };
  const A = new Int32Array(E.length);
  const B = new Int32Array(E.length);
  E.forEach((e, k) => {
    A[k] = vert(e[0], e[1]);
    B[k] = vert(e[e.length - 2], e[e.length - 1]);
  });
  const splits = new Array(E.length);
  const split = (k, t, v) => {
    if (v === A[k] || v === B[k]) {
      // volta fechada numa curva só passa duas vezes no mesmo ponto; o resto é ponta
      return;
    }
    const list = (splits[k] ||= []);
    for (const s of list) if (s[1] === v && Math.abs(s[0] - t) < 0.02) return;
    list.push([t, v]);
  };

  // 4. vértice em cima de uma borda corta a borda
  const drop = (v) => {
    const [x, y] = [VX[v], VY[v]];
    const list = cells[row(y) * cols + col(x)];
    if (!list) return;
    for (const i of list) {
      const s = segs[i];
      const k = s[0];
      if (A[k] === v || B[k] === v) continue;
      const [dx, dy] = [s[5] - s[3], s[6] - s[4]];
      const l2 = dx * dx + dy * dy;
      if (!l2) continue;
      let u = ((x - s[3]) * dx + (y - s[4]) * dy) / l2;
      const e = E[k];
      if (e.length === 4) {
        if (u < 0 || u > 1) continue;
        if (Math.abs((x - s[3]) * dy - (y - s[4]) * dx) / Math.sqrt(l2) <= T) split(k, u, v);
        continue;
      }
      if (u < -0.3 || u > 1.3) continue;
      if (Math.abs((x - s[3]) * dy - (y - s[4]) * dx) / Math.sqrt(l2) > 2 * T + Math.sqrt(l2) * 0.08) continue;
      let t = s[1] + (s[2] - s[1]) * u;
      for (let n = 0; n < 4; n++) {
        const p = at(e, t);
        const d = slope(e, t);
        t = Math.max(0, Math.min(1, t + ((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1)));
      }
      const p = at(e, t);
      if (t > 0 && t < 1 && Math.hypot(p[0] - x, p[1] - y) <= Math.max(T, Math.sqrt(l2) * 0.0035)) split(k, t, v);
    }
  };
  const n0 = VX.length;
  for (let v = 0; v < n0; v++) drop(v);

  // 5. cruzamentos
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const list = cells[r * cols + c];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const p = segs[list[i]];
        for (let j = i + 1; j < list.length; j++) {
          const q = segs[list[j]];
          if (p[0] === q[0]) continue;
          const [rx, ry, sx, sy] = [p[5] - p[3], p[6] - p[4], q[5] - q[3], q[6] - q[4]];
          const den = rx * sy - ry * sx;
          const size = Math.hypot(rx, ry) * Math.hypot(sx, sy);
          const [e, f] = [E[p[0]], E[q[0]]];
          const flat = e.length === 4 && f.length === 4;
          if (Math.abs(den) <= size * 1e-7) continue;
          const [wx, wy] = [q[3] - p[3], q[4] - p[4]];
          let u = (wx * sy - wy * sx) / den;
          let v = (wx * ry - wy * rx) / den;
          const slack = flat ? 1e-9 : 0.25;
          if (u < -slack || u > 1 + slack || v < -slack || v > 1 + slack) continue;
          let x;
          let y;
          if (flat) {
            x = p[3] + rx * u;
            y = p[4] + ry * u;
          } else {
            u = p[1] + (p[2] - p[1]) * u;
            v = q[1] + (q[2] - q[1]) * v;
            let gap = Infinity;
            for (let n = 0; n < 8; n++) {
              const a = at(e, u);
              const b = at(f, v);
              const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
              gap = Math.hypot(ex, ey);
              if (gap < T * 1e-3) break;
              const [da, db] = [slope(e, u), slope(f, v)];
              const D = da[0] * db[1] - da[1] * db[0];
              if (Math.abs(D) < 1e-12) break;
              u += (ex * db[1] - ey * db[0]) / D;
              v += (ex * da[1] - ey * da[0]) / D;
              if (u < -0.5 || u > 1.5 || v < -0.5 || v > 1.5) break;
            }
            if (!(gap < T * 0.25) || u < -1e-6 || u > 1 + 1e-6 || v < -1e-6 || v > 1 + 1e-6) continue;
            [x, y] = at(e, u);
          }
          // o mesmo par aparece em mais de uma casa: vale a do ponto
          if (flat && (col(x) !== c || row(y) !== r)) continue;
          const w = vert(x, y);
          split(p[0], u, w);
          split(q[0], v, w);
        }
      }
    }
  for (let v = n0; v < VX.length; v++) drop(v);

  // 6. pedaços entre cortes; pedaço repetido conta uma vez
  const parts = [];
  const twin = new Map();
  const N = VX.length;
  for (let k = 0; k < E.length; k++) {
    const e = E[k];
    const list = splits[k] ? splits[k].sort((a, b) => a[0] - b[0]) : [];
    let [t0, v0] = [0, A[k]];
    for (let i = 0; i <= list.length; i++) {
      const [t1, v1] = i < list.length ? list[i] : [1, B[k]];
      if (v1 === v0) {
        if (e.length === 4 || t1 - t0 < 0.2) {
          if (i === list.length || e.length === 4) continue;
          t0 = t1;
          continue;
        }
      }
      const mid = e.length === 4 ? [(VX[v0] + VX[v1]) / 2, (VY[v0] + VY[v1]) / 2] : at(e, (t0 + t1) / 2);
      const len = Math.hypot(VX[v1] - VX[v0], VY[v1] - VY[v0]);
      const id = v0 < v1 ? v0 * N + v1 : v1 * N + v0;
      const same = twin.get(id);
      const slackM = Math.max(T, len * 0.0012);
      let dup = false;
      if (same) for (const m of same) if (Math.hypot(parts[m].mid[0] - mid[0], parts[m].mid[1] - mid[1]) <= slackM * 1.5) {
        dup = true;
        break;
      }
      if (!dup) {
        const p = { k, t0, t1, a: v0, b: v1, mid, len, l: -1, r: -1 };
        const n = parts.push(p) - 1;
        same ? same.push(n) : twin.set(id, [n]);
      }
      [t0, v0] = [t1, v1];
    }
  }

  // 7. que cor aparece de cada lado
  const ig = Math.max(g, Math.sqrt((gw * gh) / Math.min(200000, Math.max(1, items.length))));
  const ic = Math.max(1, Math.ceil(gw / ig));
  const ir = Math.max(1, Math.ceil(gh / ig));
  const icol = (x) => Math.floor((x - gx0) / ig);
  const irow = (y) => Math.floor((y - gy0) / ig);
  const shelf = new Array(ic * ir);
  for (let z = items.length - 1; z >= (bg >= 0 ? 1 : 0); z--) {
    const b = items[z].box;
    for (let r = Math.max(0, irow(b[1])); r <= Math.min(ir - 1, irow(b[3])); r++) for (let c = Math.max(0, icol(b[0])); c <= Math.min(ic - 1, icol(b[2])); c++) (shelf[r * ic + c] ||= []).push(items[z]);
  }
  const top = (x, y) => {
    if (x < X0 || y < Y0 || x > X1 || y > Y1) return -1;
    const c = icol(x);
    const r = irow(y);
    if (c >= 0 && r >= 0 && c < ic && r < ir) {
      const list = shelf[r * ic + c];
      if (list) for (const it of list) if (inItem(it, x, y)) return it.paint;
    }
    return bg;
  };
  // cada pedaço dá um palpite de cada lado; quem decide é a área inteira, pra
  // dois pedaços da mesma área nunca discordarem (e o contorno sempre fechar)
  const M = parts.length;
  const guess = new Int32Array(M * 2);
  parts.forEach((p, i) => {
    const e = E[p.k];
    const d = e.length === 4 ? [VX[p.b] - VX[p.a], VY[p.b] - VY[p.a]] : slope(e, (p.t0 + p.t1) / 2);
    const n = Math.hypot(d[0], d[1]) || 1;
    const h = e.length === 4 ? 3 * T : Math.max(3 * T, p.len * 0.0025);
    const [nx, ny] = [(-d[1] / n) * h, (d[0] / n) * h];
    guess[i * 2] = top(p.mid[0] + nx, p.mid[1] + ny);
    guess[i * 2 + 1] = top(p.mid[0] - nx, p.mid[1] - ny);
  });
  // meia-borda 2i vai de a pra b; 2i+1 volta
  const fan = new Array(N);
  for (let i = 0; i < M; i++) {
    (fan[parts[i].a] ||= []).push(i * 2);
    (fan[parts[i].b] ||= []).push(i * 2 + 1);
  }
  const spot = new Int32Array(M * 2);
  const ang = new Float64Array(M * 2);
  for (let v = 0; v < N; v++) {
    const f = fan[v];
    if (!f) continue;
    if (f.length > 1) {
      // todas olhadas à mesma distância do canto: curvas tangentes se separam
      let r = Infinity;
      for (const h of f) r = Math.min(r, parts[h >> 1].len || r);
      r = Number.isFinite(r) ? r * 0.35 : T;
      for (const h of f) {
        const p = parts[h >> 1];
        const e = E[p.k];
        const on = !(h & 1);
        let x;
        let y;
        if (e.length === 4) [x, y] = on ? [VX[p.b], VY[p.b]] : [VX[p.a], VY[p.a]];
        else {
          let w = 0.3;
          let q;
          for (let n = 0; n < 6; n++) {
            q = at(e, on ? p.t0 + (p.t1 - p.t0) * w : p.t1 - (p.t1 - p.t0) * w);
            const d = Math.hypot(q[0] - VX[v], q[1] - VY[v]);
            if (Math.abs(d - r) < r * 0.02) break;
            w = Math.min(0.9, Math.max(1e-4, (w * r) / (d || r)));
          }
          [x, y] = q;
        }
        ang[h] = Math.atan2(y - VY[v], x - VX[v]);
      }
      f.sort((a, b) => ang[a] - ang[b]);
    }
    for (let i = 0; i < f.length; i++) spot[f[i]] = i;
  }
  // quem vem depois, com a área do lado de dentro
  const next = (h) => {
    const p = parts[h >> 1];
    const f = fan[h & 1 ? p.b : p.a];
    return f[(spot[h] + f.length - 1) % f.length];
  };
  const side = new Int32Array(M * 2).fill(-9);
  for (let h0 = 0; h0 < M * 2; h0++) {
    if (side[h0] !== -9) continue;
    const ringH = [];
    const votes = new Map();
    let h = h0;
    do {
      ringH.push(h);
      side[h] = -8;
      votes.set(guess[h], (votes.get(guess[h]) || 0) + parts[h >> 1].len);
      h = next(h ^ 1);
    } while (h !== h0 && side[h] === -9);
    let [win, most] = [-1, -1];
    for (const [c, w] of votes) if (w > most) (most = w), (win = c);
    for (const q of ringH) side[q] = win;
  }
  const live = [];
  parts.forEach((p, i) => {
    p.l = side[i * 2];
    p.r = side[i * 2 + 1];
    if (p.l !== p.r) live.push(p);
  });

  // 8. costura os pedaços em voltas, cor por cor
  const used = new Uint8Array(M * 2);
  const headOf = (d) => (d.on ? d.p.b : d.p.a);
  const tailOf = (d) => (d.on ? d.p.a : d.p.b);
  const shape = (d) => {
    const { p, on } = d;
    const e = cut(E[p.k], p.t0, p.t1);
    e[0] = VX[p.a];
    e[1] = VY[p.a];
    e[e.length - 2] = VX[p.b];
    e[e.length - 1] = VY[p.b];
    return on ? e : flipE(e);
  };
  const areaOf = (list) => {
    let s = 0;
    for (const e of list) {
      if (e.length === 4) s += e[0] * e[3] - e[2] * e[1];
      else {
        const [x0, y0, x1, y1, x2, y2, x3, y3] = e;
        s += (3 * (2 * (x0 * y1 - x1 * y0) + (x0 * y2 - x2 * y0) + (x1 * y2 - x2 * y1) + (x1 * y3 - x3 * y1) + 2 * (x2 * y3 - x3 * y2)) + (x0 * y3 - x3 * y0)) / 10;
      }
    }
    return s / 2;
  };
  const loops = new Map();
  let torn = 0;
  for (let h0 = 0; h0 < M * 2; h0++) {
    const paint = side[h0];
    if (used[h0] || paint < 0 || paint === bg || side[h0 ^ 1] === paint) continue;
    const run = [];
    let h = h0;
    while (!used[h]) {
      used[h] = 1;
      run.push({ p: parts[h >> 1], on: !(h & 1) });
      // gira por dentro da cor até achar a próxima borda dela
      let o = next(h ^ 1);
      for (let n = 0; n < 1000 && side[o ^ 1] === paint; n++) o = next(o);
      h = o;
    }
    if (h !== h0) torn += parts[h0 >> 1].len;
    const es = run.map(shape);
    const area = areaOf(es);
    if (Math.abs(area) < 40 * T * T) continue;
    if (!loops.has(paint)) loops.set(paint, []);
    loops.get(paint).push({ run, es, area });
  }
  if (torn > (gw + gh) * 0.002) return null;

  // 9. ordem: a cor que ocupa mais vai embaixo
  const total = new Map([...loops].map(([p, l]) => [p, l.reduce((s, o) => s + o.area, 0)]));
  const order = [...loops.keys()].sort((a, b) => total.get(b) - total.get(a) || a - b);
  const rank = new Map([[-1, -2], [bg, -1], ...order.map((p, i) => [p, i])]);
  if (bg < 0) rank.set(-1, -2);
  // pedaços por casa, pra saber o que mora dentro de um furo
  const held = new Array(ic * ir);
  for (const p of live) {
    const c = Math.max(0, Math.min(ic - 1, icol(p.mid[0])));
    const r = Math.max(0, Math.min(ir - 1, irow(p.mid[1])));
    (held[r * ic + c] ||= []).push(p);
  }
  const boxOf = (es) => {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const e of es) for (let i = 0; i < e.length; i += 2) (b[0] = Math.min(b[0], e[i])), (b[1] = Math.min(b[1], e[i + 1])), (b[2] = Math.max(b[2], e[i])), (b[3] = Math.max(b[3], e[i + 1]));
    return b;
  };
  const layers = [];
  for (const paint of order) {
    const me = rank.get(paint);
    const other = (d) => rank.get(d.on ? d.p.r : d.p.l) ?? -2;
    const outer = [];
    const holes = [];
    for (const lp of loops.get(paint)) {
      lp.box = boxOf(lp.es);
      if (lp.area < 0 && lp.run.every((d) => other(d) > me)) {
        // furo todo coberto por quem vem depois: não precisa existir
        let low = false;
        const b = lp.box;
        for (let r = Math.max(0, irow(b[1])); r <= Math.min(ir - 1, irow(b[3])) && !low; r++)
          for (let c = Math.max(0, icol(b[0])); c <= Math.min(ic - 1, icol(b[2])) && !low; c++)
            for (const p of held[r * ic + c] || []) {
              if (Math.min(rank.get(p.l) ?? -2, rank.get(p.r) ?? -2) >= me) continue;
              if (winds(lp.es, p.mid[0], p.mid[1])) {
                low = true;
                break;
              }
            }
        if (!low) continue;
      }
      (lp.area > 0 ? outer : holes).push(lp);
    }
    for (const lp of [...outer, ...holes]) lp.path = finish(lp, (d) => other(d) > me, me);
    // cada furo com a forma que o contém
    const parts2 = outer.sort((a, b) => a.area - b.area).map((o) => ({ o, list: [o.path] }));
    const bins = new Map();
    const big = [];
    const bk = (x, y) => Math.floor(x / (ig * 4)) * 1e6 + Math.floor(y / (ig * 4));
    parts2.forEach((q, i) => {
      const b = q.o.box;
      if ((b[2] - b[0]) * (b[3] - b[1]) > ig * ig * 400) return big.push(i);
      for (let y = Math.floor(b[1] / (ig * 4)); y <= Math.floor(b[3] / (ig * 4)); y++) for (let x = Math.floor(b[0] / (ig * 4)); x <= Math.floor(b[2] / (ig * 4)); x++) {
        const k = x * 1e6 + y;
        bins.has(k) ? bins.get(k).push(i) : bins.set(k, [i]);
      }
    });
    for (const h of holes) {
      const p = h.run[0].p.mid;
      // um ponto logo pra dentro da forma, colado na borda do furo
      const e = h.es[0];
      const d = slope(e, 0.5);
      const n = Math.hypot(d[0], d[1]) || 1;
      const m = at(e, 0.5);
      const q = [m[0] - (d[1] / n) * 3 * T, m[1] + (d[0] / n) * 3 * T];
      const list = [...(bins.get(bk(p[0], p[1])) || []), ...big].sort((a, b) => a - b);
      const home = list.find((i) => winds(parts2[i].o.es, q[0], q[1]) !== 0);
      (parts2[home] || parts2.at(-1))?.list.push(h.path);
    }
    layers.push({ paint, parts: parts2.map((q) => q.list) });
  }
  return { bg, layers };

  // 10. a volta pronta: junta trechos em linha e passa o fio por baixo da vizinha
  function finish(lp, under, me) {
    const list = [];
    lp.run.forEach((d, i) => {
      const e = lp.es[i];
      const u = under(d);
      const last = list.at(-1);
      if (last && last.u === u && joins(last, d, e)) return;
      list.push({ e, u, k: d.p.k, on: d.on, t0: d.p.t0, t1: d.p.t1 });
    });
    if (list.length > 2) {
      const [a, z] = [list[0], list.at(-1)];
      if (a.u === z.u && a.e.length === 4 && z.e.length === 4 && inLine(z.e, a.e)) {
        a.e = [z.e[0], z.e[1], a.e[2], a.e[3]];
        list.pop();
      }
    }
    if (!list.some((s) => s.u)) return list.map((s) => s.e);
    // até onde dá pra entrar sem aparecer do outro lado da vizinha
    for (const s of list) {
      if (!s.u) continue;
      const len = Math.hypot(s.e.at(-2) - s.e[0], s.e.at(-1) - s.e[1]);
      let d = Math.min(lip, Math.max(3 * T, len * 0.22));
      for (; d > 3 * T; d /= 2) {
        let ok = true;
        for (const t of [0.03, 0.25, 0.5, 0.75, 0.97]) {
          const p = at(s.e, t);
          const v = slope(s.e, t);
          const n = Math.hypot(v[0], v[1]) || 1;
          const c = top(p[0] + (v[1] / n) * d * 1.15, p[1] - (v[0] / n) * d * 1.15);
          if (!((rank.get(c) ?? -2) >= me)) {
            ok = false;
            break;
          }
        }
        if (ok) break;
      }
      s.d = d;
    }
    const all = list.every((s) => s.u);
    const n = list.length;
    const push = (out, x, y) => {
      const p = out.at(-1);
      const [px, py] = p ? [p.at(-2), p.at(-1)] : out.from;
      if (Math.hypot(px - x, py - y) > T * 0.5) out.push([px, py, x, y]);
    };
    const off = (e, d) => {
      const o = (t) => {
        const v = slope(e, t);
        const l = Math.hypot(v[0], v[1]) || 1;
        return [(v[1] / l) * d, (-v[0] / l) * d];
      };
      const [a, b] = [o(0), o(1)];
      if (e.length === 4) return [e[0] + a[0], e[1] + a[1], e[2] + b[0], e[3] + b[1]];
      return [e[0] + a[0], e[1] + a[1], e[2] + a[0], e[3] + a[1], e[4] + b[0], e[5] + b[1], e[6] + b[0], e[7] + b[1]];
    };
    const pre = list.map((s) => (s.u ? off(s.e, s.d) : s.e));
    // canto entre dois fios retos: o encontro das duas paralelas
    const corner = (i, j) => {
      const [a, b] = [pre[i], pre[j]];
      if (a.length !== 4 || b.length !== 4) return null;
      const [rx, ry, sx, sy] = [a[2] - a[0], a[3] - a[1], b[2] - b[0], b[3] - b[1]];
      const den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-9 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) return null;
      const u = ((b[0] - a[0]) * sy - (b[1] - a[1]) * sx) / den;
      const p = [a[0] + rx * u, a[1] + ry * u];
      const v = list[j].e;
      return Math.hypot(p[0] - v[0], p[1] - v[1]) <= 2.2 * Math.max(list[i].d, list[j].d) ? p : null;
    };
    const fits = (x, y) => (rank.get(top(x, y)) ?? -2) >= me;
    // canto onde mora uma terceira cor: o fio para antes, dos dois lados
    const open = (i, j) => {
      if (!list[i].u || !list[j].u) return true;
      const [a, b, v] = [pre[i], pre[j], list[j].e];
      const c = corner(i, j);
      const p = [[a.at(-2), a.at(-1)], [b[0], b[1]]];
      if (c) p.push(c);
      else p.push([(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]);
      return !p.every(([x, y]) => fits(v[0] + (x - v[0]) * 1.1, v[1] + (y - v[1]) * 1.1));
    };
    const gaps = list.map((_, i) => open((i + n - 1) % n, i));
    // recuo da ponta: cresce até a diagonal cair em cor que cobre
    const inset = (s, end) => {
      const e = s.e;
      const len = Math.hypot(e.at(-2) - e[0], e.at(-1) - e[1]) || 1;
      const v = slope(e, end ? 1 : 0);
      const l = Math.hypot(v[0], v[1]) || 1;
      const [tx, ty] = end ? [-v[0] / l, -v[1] / l] : [v[0] / l, v[1] / l];
      const [x, y] = end ? [e.at(-2), e.at(-1)] : [e[0], e[1]];
      const [nx, ny] = [(v[1] / l) * s.d, (-v[0] / l) * s.d];
      for (let k = Math.min(s.d, len * 0.2); ; k *= 1.7) if (k > len * 0.42 || fits(x + tx * k + nx * 1.1, y + ty * k + ny * 1.1)) {
        k = Math.min(k, len * 0.42);
        return [tx * k, ty * k];
      }
    };
    const start = all ? 0 : list.findIndex((s, i) => !s.u && list[(i + 1) % n].u);
    const seq = Array.from({ length: n }, (_, i) => (start + i) % n);
    const out = [];
    const s0 = list[seq[0]];
    const c0 = all && !gaps[seq[0]] ? corner(seq[n - 1], seq[0]) : null;
    out.from = all && !gaps[seq[0]] ? c0 || [pre[seq[0]][0], pre[seq[0]][1]] : [s0.e[0], s0.e[1]];
    seq.forEach((i, q) => {
      const s = list[i];
      const e = pre[i];
      const [bi, ni] = [seq[(q + n - 1) % n], seq[(q + 1) % n]];
      if (!s.u) {
        push(out, e[0], e[1]);
        out.push(e.slice());
        return;
      }
      const piece = e.slice();
      // ponta do fio entra na diagonal, pra não cutucar a terceira cor
      if (gaps[i]) {
        const v = inset(s, false);
        push(out, s.e[0], s.e[1]);
        piece[0] += v[0];
        piece[1] += v[1];
      } else {
        const c = corner(bi, i);
        if (c) [piece[0], piece[1]] = c;
      }
      if (gaps[ni]) {
        const v = inset(s, true);
        piece[piece.length - 2] += v[0];
        piece[piece.length - 1] += v[1];
      } else {
        const c = corner(i, ni);
        if (c) [piece[piece.length - 2], piece[piece.length - 1]] = c;
      }
      push(out, piece[0], piece[1]);
      out.push(piece);
    });
    return out;
  }
  function inLine(a, b) {
    const [ax, ay, bx, by] = [a[2] - a[0], a[3] - a[1], b[2] - b[0], b[3] - b[1]];
    if (ax * bx + ay * by <= 0) return false;
    const [lx, ly] = [b[2] - a[0], b[3] - a[1]];
    return Math.abs((a[2] - a[0]) * ly - (a[3] - a[1]) * lx) / (Math.hypot(lx, ly) || 1) <= T;
  }
  function joins(s, d, e) {
    if (s.e.length === 4 && e.length === 4) {
      if (!inLine(s.e, e)) return false;
      s.e = [s.e[0], s.e[1], e[2], e[3]];
      return true;
    }
    // a mesma curva, cortada por algo que não aparece: volta a ser uma só
    if (s.k !== d.p.k || s.on !== d.on || e.length === 4) return false;
    if (d.on ? Math.abs(s.t1 - d.p.t0) > 1e-9 : Math.abs(s.t0 - d.p.t1) > 1e-9) return false;
    if (d.on) s.t1 = d.p.t1;
    else s.t0 = d.p.t0;
    const whole = cut(E[s.k], s.t0, s.t1);
    const w = d.on ? whole : flipE(whole);
    w[0] = s.e[0];
    w[1] = s.e[1];
    w[6] = e[6];
    w[7] = e[7];
    s.e = w;
    return true;
  }
}

// contorno em texto: M absoluto, o resto relativo e curto
function pathText(loops, dec) {
  const q = 10 ** dec;
  const r = (v) => Math.round(v * q) / q;
  const say = (list) => list.reduce((s, v) => {
    const t = String(r(v)).replace(/^(-?)0\./, '$1.');
    return s + (s && t[0] !== '-' ? ' ' : '') + t;
  }, '');
  let out = '';
  for (const lp of loops) {
    if (!lp.length) continue;
    let [x, y] = [r(lp[0][0]), r(lp[0][1])];
    const from = [x, y];
    out += 'M' + say([x, y]);
    lp.forEach((e, i) => {
      const [ex, ey] = [r(e.at(-2)), r(e.at(-1))];
      if (e.length === 4) {
        if (ex === x && ey === y) return;
        if (i === lp.length - 1 && ex === from[0] && ey === from[1]) return;
        out += ey === y ? 'h' + say([ex - x]) : ex === x ? 'v' + say([ey - y]) : 'l' + say([ex - x, ey - y]);
      } else out += 'c' + say([e[2] - x, e[3] - y, e[4] - x, e[5] - y, ex - x, ey - y]);
      [x, y] = [ex, ey];
    });
    out += 'z';
  }
  return out;
}

/**
 * O mesmo desenho, montado sem emenda.
 * @param {string} text SVG inteiro
 * @param {{ loose?: number, max?: number }} [o] loose: até quantas peças saem separadas (acima disso, um caminho por cor)
 * @returns {string} o SVG novo, ou o original quando não dá pra juntar
 */
export function weldSvg(text, { loose = 3000, max = 1200000 } = {}) {
  let root;
  try {
    root = parseSvg(text);
  } catch {
    return text;
  }
  if (!root) return text;
  const vb = (root.a.viewBox || '').trim().split(/[\s,]+/).map(Number);
  const size = [parseFloat(root.a.width), parseFloat(root.a.height)];
  const box = vb.length === 4 && vb.every(Number.isFinite) ? [vb[0], vb[1], vb[0] + vb[2], vb[1] + vb[3]] : [0, 0, ...size];
  if (!box.every(Number.isFinite) || !(box[2] > box[0]) || !(box[3] > box[1])) return text;
  const long = Math.max(box[2] - box[0], box[3] - box[1]);
  const dec = long < 60 ? 4 : long < 300 ? 3 : 2;
  const defs = [];
  let broke = false;
  let budget = max;

  const group = (kids, ctx, scale) => {
    // dentro de um grupo com escala própria, a folga acompanha
    const tol = Math.max(long * 2e-5, Math.min(0.03, long * 1e-4)) / scale;
    const area = scale === 1 && ctx.root ? box : null;
    const { rows, edges } = collect(root, kids, ctx, { tol, area, group: (n, c, s) => group(n, c, scale * s) });
    budget -= edges;
    if (budget < 0) broke = true;
    if (broke) return '';
    let out = '';
    for (const row of rows) {
      if (row.raw) {
        out += row.raw;
        continue;
      }
      let b = area;
      if (!b) {
        b = [Infinity, Infinity, -Infinity, -Infinity];
        for (const it of row.items) (b[0] = Math.min(b[0], it.box[0])), (b[1] = Math.min(b[1], it.box[1])), (b[2] = Math.max(b[2], it.box[2])), (b[3] = Math.max(b[3], it.box[3]));
      }
      const done = weldItems(row.items, { box: b, tol, lip: long / 700 / scale });
      if (!done) {
        broke = true;
        return '';
      }
      const paint = (i) => {
        const p = row.paints[i];
        if (p.def && !p.id) {
          p.id = `kd${defs.length + 1}`;
          defs.push(p.def.replace('"@"', `"${p.id}"`));
        }
        return p.def ? `url(#${p.id})` : p.color;
      };
      const d2 = scale === 1 ? dec : Math.min(5, dec + Math.max(0, Math.ceil(Math.log10(scale))));
      if (done.bg >= 0) out += `<path fill="${paint(done.bg)}" d="${pathText([[[b[0], b[1], b[2], b[1]], [b[2], b[1], b[2], b[3]], [b[2], b[3], b[0], b[3]], [b[0], b[3], b[0], b[1]]]], d2)}"/>`;
      const many = done.layers.reduce((s, l) => s + l.parts.length, 0) > loose;
      for (const l of done.layers) {
        if (!l.parts.length) continue;
        const fill = paint(l.paint);
        if (many || l.parts.length === 1) out += `<path fill="${fill}" d="${l.parts.map((p) => pathText(p, d2)).join('')}"/>`;
        else out += `<g fill="${fill}">${l.parts.map((p) => `<path d="${pathText(p, d2)}"/>`).join('')}</g>`;
      }
    }
    return out;
  };
  let body;
  try {
    body = group(root.kids, { root: true, m: [1, 0, 0, 1, 0, 0], fill: root.a.fill || '#000000', color: 'black', clips: [], chain: [], stroke: 'none' }, 1);
  } catch (err) {
    console.error('Kata: o vetor saiu sem juntar', err);
    return text;
  }
  if (broke) return text;
  return writeSvg(root, body, defs);
}
